"""Offline, append-only N2 sentence revision. No network, environment or model access."""
from __future__ import annotations

import argparse
import hashlib
import json
import math
from pathlib import Path
import re
import subprocess
import wave

CATALOG_SCHEMA = "routine.radio-sentences.catalog.v1"
AUDIO_SCHEMA = "routine.radio-sentences.audio.v1"
BOUNDARY_SCHEMA = "routine.radio-sentences.boundaries.v1"
TRANSLATION_SCHEMA = "routine.radio-sentences.translations.v1"
ROOT = Path(__file__).resolve().parents[2]


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read_json(file):
    return json.loads(Path(file).read_text(encoding="utf-8-sig"))


def write_json_new(file, value):
    with Path(file).open("x", encoding="utf-8", newline="\n") as stream:
        stream.write(json.dumps(value, ensure_ascii=False, indent=2) + "\n")


def inside(base, relative):
    path = Path(relative)
    require(not path.is_absolute() and ".." not in path.parts and "\\" not in str(relative), "Unsafe relative path")
    resolved = (base / path).resolve()
    require(resolved.is_relative_to(base.resolve()), "Path escapes source/revision")
    return resolved


def split_ja(text):
    """Split only at 。, retain punctuation/closing quotes and exact source offsets."""
    require(isinstance(text, str) and text.strip(), "Empty Japanese paragraph")
    spans = []
    begin = 0
    while begin < len(text):
        while begin < len(text) and text[begin].isspace():
            begin += 1
        if begin == len(text):
            break
        stop = text.find("。", begin)
        end = len(text) if stop < 0 else stop + 1
        while end < len(text) and text[end] in "」』）】”’":
            end += 1
        trimmed = end
        while trimmed > begin and text[trimmed - 1].isspace():
            trimmed -= 1
        spans.append((begin, trimmed, text[begin:trimmed]))
        begin = end
    return spans


def protected_inputs(root):
    names = ["assets/radio/n2-programs.json", "assets/radio/n2RadioAudio.ts"]
    return {name: digest((root / name).read_bytes()) for name in names}


def audit_existing(folder):
    """Inventory existing JSON only. Spot-check transcripts never become boundary evidence."""
    result = []
    for file in sorted(Path(folder).glob("*.json")):
        if not re.search(r"asr|align", file.name, re.I):
            continue
        value = read_json(file)
        keys = sorted(value) if isinstance(value, dict) else []
        result.append({"file": file.name, "sha256": digest(file.read_bytes()),
                       "shape": "object" if isinstance(value, dict) else "array",
                       "keys": keys,
                       "timingKeysPresent": any(k in keys for k in ["segments", "words", "timestamps", "start", "end"]),
                       "acceptedAsSentenceBoundaries": False})
    return {"files": result, "count": len(result), "policy": "explicit reviewed sentence-boundaries input only"}


def source_snapshot(root, manifest_file):
    rows = read_json(manifest_file)
    require(isinstance(rows, list), "Source audio manifest must be an array")
    records = []
    seen = set()
    for row in rows:
        require(row["key"] not in seen, "Duplicate source audio key")
        seen.add(row["key"])
        file = inside(root, row["file"])
        require(file.is_relative_to((root / "assets/radio").resolve()), "Source audio outside radio assets")
        raw = file.read_bytes()
        require(raw and digest(raw) == row["sha256"] and len(raw) == row["bytes"], "Source MP3 hash/size mismatch")
        duration = row["duration"]
        require(type(duration) in (int, float) and math.isfinite(duration) and duration > 0, "Invalid source duration")
        records.append({"key": row["key"], "file": row["file"], "sha256": row["sha256"], "bytes": len(raw),
                        "durationSeconds": duration, "jaSha256": digest(row["payload"]["input"].encode("utf-8"))})
    return {"schema": "routine.radio-sentences.sources.v1", "inputHashes": protected_inputs(root),
            "originalAudioManifestSha256": digest(Path(manifest_file).read_bytes()), "entries": records}


def make_catalog(root, sources, revision):
    original = read_json(root / "assets/radio/n2-programs.json")
    require(sources["inputHashes"] == protected_inputs(root), "Protected source catalog/audio map changed")
    audio = {r["key"]: r for r in sources["entries"]}
    require(len(audio) == len(sources["entries"]), "Duplicate source audio entries")
    programs, parents, sentences, ids, used_audio = [], [], [], set(), set()
    for program in original["programs"]:
        require(re.fullmatch(r"n2-\d{2}", program["id"]), "Invalid legacy program ID")
        program_ids = []
        for parent in program["sentences"]:
            require(type(parent["id"]) is int and parent["id"] > 0, "Invalid legacy paragraph ID")
            key = parent["audio"]
            require(key == f'{program["id"]}/{parent["id"]:03d}' and key not in used_audio, "Legacy paragraph/audio identity mismatch")
            used_audio.add(key)
            require(key in audio and audio[key]["jaSha256"] == digest(parent["ja"].encode("utf-8")), "Source audio text hash mismatch")
            parent_id = key
            parents.append({"id": parent_id, "programId": program["id"], "legacyParagraphId": parent["id"],
                            "legacyAudioKey": key, "ja": parent["ja"], "ko": parent["ko"], "jaSha256": audio[key]["jaSha256"]})
            occurrences = {}
            for ordinal, (start, end, text) in enumerate(split_ja(parent["ja"]), 1):
                text_hash = digest(text.encode("utf-8"))
                occurrences[text_hash] = occurrences.get(text_hash, 0) + 1
                occurrence = occurrences[text_hash]
                sid = f'{program["id"]}.p{parent["id"]:03d}.s{text_hash[:16]}' + (f".r{occurrence}" if occurrence > 1 else "")
                require(sid not in ids, "Stable ID collision")
                ids.add(sid)
                program_ids.append(sid)
                sentences.append({"id": sid, "programId": program["id"], "paragraphRef": parent_id,
                                  "ordinalInParagraph": ordinal, "ordinalInProgram": len(program_ids),
                                  "sourceSpan": {"start": start, "end": end, "unit": "unicode-code-point"},
                                  "ja": text, "jaSha256": text_hash, "ko": None,
                                  "koStatus": "pending_sentence_mapping"})
        programs.append({"id": program["id"], "title": program["title"], "level": program["level"], "sentenceIds": program_ids})
    require(used_audio == set(audio), "Source manifest has missing/extra paragraphs")
    return {"schema": CATALOG_SCHEMA, "revision": revision, "sourceProgramsSha256": sources["inputHashes"]["assets/radio/n2-programs.json"],
            "legacyProgressIdsChanged": False, "programs": programs, "paragraphs": parents, "sentences": sentences}


def reviewed_input(file, schema, catalog):
    if file is None:
        return [], None
    raw = Path(file).read_bytes()
    doc = read_json(file)
    require(doc.get("schema") == schema and doc.get("sourceProgramsSha256") == catalog["sourceProgramsSha256"], "Stale/invalid reviewed input schema/source")
    require(isinstance(doc.get("entries"), list), "Reviewed input entries must be an array")
    return doc["entries"], digest(raw)


def apply_translations(catalog, file):
    rows, proof = reviewed_input(file, TRANSLATION_SCHEMA, catalog)
    sentences = {s["id"]: s for s in catalog["sentences"]}
    parents = {p["id"]: p for p in catalog["paragraphs"]}
    seen = set()
    for row in rows:
        sid = row["sentenceId"]
        require(sid in sentences and sid not in seen, "Unknown/duplicate translation sentence ID")
        seen.add(sid)
        sentence = sentences[sid]
        require(row.get("jaSha256") == sentence["jaSha256"], "Translation text hash mismatch")
        require(row.get("reviewed") is True and isinstance(row.get("reviewer"), str) and row["reviewer"].strip(), "Translation needs explicit review")
        ko = row.get("ko")
        require(isinstance(ko, str) and ko.strip(), "Empty sentence translation")
        parent = parents[sentence["paragraphRef"]]
        require(len(split_ja(parent["ja"])) == 1 or ko.strip() != parent["ko"].strip(), "Do not copy multi-sentence paragraph Korean into a sentence")
        sentence.update(ko=ko, koStatus="reviewed_sentence_mapping", koEvidence={"inputSha256": proof, "reviewer": row["reviewer"]})


def boundaries(catalog, sources, file):
    rows, proof = reviewed_input(file, BOUNDARY_SCHEMA, catalog)
    sentences = {s["id"]: s for s in catalog["sentences"]}
    audio = {r["key"]: r for r in sources["entries"]}
    found, groups = {}, {}
    for row in rows:
        sid = row["sentenceId"]
        require(sid in sentences and sid not in found, "Unknown/duplicate boundary sentence ID")
        sentence = sentences[sid]
        source = audio[sentence["paragraphRef"]]
        require(row.get("jaSha256") == sentence["jaSha256"] and row.get("ja") == sentence["ja"], "Boundary exact Japanese/hash mismatch")
        require(row.get("sourceAudioSha256") == source["sha256"], "Boundary source MP3 hash mismatch")
        start, end = row.get("startSeconds"), row.get("endSeconds")
        require(all(type(t) in (int, float) and math.isfinite(t) for t in [start, end]), "Boundary needs finite numeric times")
        require(0 <= start < end <= source["durationSeconds"], "Boundary outside source audio")
        evidence = row.get("evidence", {})
        require(evidence.get("method") in ["human-reviewed-forced-alignment", "human-annotated-boundaries"] and evidence.get("reviewed") is True,
                "Uniform/silence/unreviewed timing cannot authorize clips")
        require(all(isinstance(evidence.get(k), str) and evidence[k].strip() for k in ["reviewer", "reference"]), "Boundary review provenance required")
        accepted = {"startSeconds": start, "endSeconds": end, "inputSha256": proof, "evidence": evidence}
        found[sid] = accepted
        groups.setdefault(sentence["paragraphRef"], []).append((sentence["ordinalInParagraph"], start, end))
    for rows in groups.values():
        ordered = sorted(rows)
        require(all(b[1] >= a[2] for a, b in zip(ordered, ordered[1:])), "Sentence boundaries overlap/reverse within a paragraph")
    return found


def inspect_wav(file, expected_duration):
    with wave.open(str(file), "rb") as clip:
        frames, rate = clip.getnframes(), clip.getframerate()
        require(clip.getnchannels() == 1 and clip.getsampwidth() == 2 and rate == 24000 and frames > 0, "Invalid decoded sentence clip format")
        require(len(clip.readframes(frames)) == frames * 2, "Truncated WAV")
    require(abs(frames / rate - expected_duration) <= 2 / rate, "Clip duration differs from approved boundary")
    raw = Path(file).read_bytes()
    return {"sha256": digest(raw), "bytes": len(raw), "durationSeconds": frames / rate,
            "sampleRate": rate, "frames": frames, "channels": 1, "sampleWidthBytes": 2}


def extract_clip(ffmpeg, source, target, boundary):
    require(Path(ffmpeg).is_file() and not target.exists(), "Existing FFmpeg required; output must not exist")
    args = [str(ffmpeg), "-nostdin", "-hide_banner", "-loglevel", "error", "-threads", "1", "-n", "-i", str(source),
            "-ss", str(boundary["startSeconds"]), "-t", str(boundary["endSeconds"] - boundary["startSeconds"]),
            "-map", "0:a:0", "-vn", "-ac", "1", "-ar", "24000", "-c:a", "pcm_s16le", "-threads", "1", "-map_metadata", "-1", str(target)]
    subprocess.run(args, check=True, capture_output=True, timeout=60)
    return inspect_wav(target, boundary["endSeconds"] - boundary["startSeconds"])


def revision_path(root, revision):
    require(re.fullmatch(r"n2-sentences-[a-z0-9-]+", revision), "Invalid independent revision name")
    return inside(root, f"assets/radio/revisions/{revision}")


def build(root, production, revision, alignment=None, translations=None, extract=False, ffmpeg=None):
    root = Path(root).resolve()
    output = revision_path(root, revision)
    require(not output.exists(), "Revision already exists; never overwrite, verify it or choose a new revision")
    sources = source_snapshot(root, Path(production) / "audio-manifest.json")
    catalog = make_catalog(root, sources, revision)
    apply_translations(catalog, translations)
    approved = boundaries(catalog, sources, alignment)
    require(not extract or (approved and ffmpeg and Path(ffmpeg).is_file()), "Extraction needs reviewed boundaries and existing FFmpeg; no downloads")
    audit = audit_existing(production)
    output.mkdir(parents=True, exist_ok=False)
    audio = {r["key"]: r for r in sources["entries"]}
    entries = []
    for sentence in catalog["sentences"]:
        sid, parent = sentence["id"], audio[sentence["paragraphRef"]]
        bound = approved.get(sid)
        entry = {"sentenceId": sid, "jaSha256": sentence["jaSha256"], "sourceAudioKey": parent["key"],
                 "sourceAudioSha256": parent["sha256"], "status": "pending_alignment" if not bound else "pending_extraction",
                 "pending": True, "playable": False, "file": None, "sha256": None, "bytes": None,
                 "durationSeconds": None, "alignment": bound}
        if bound and extract:
            clips = output / "clips"
            clips.mkdir(exist_ok=True)
            relative = f"clips/{sid}.wav"
            info = extract_clip(ffmpeg, inside(root, parent["file"]), output / relative, bound)
            entry.update(info, status="ready", pending=False, playable=True, file=relative)
        entries.append(entry)
    manifest = {"schema": AUDIO_SCHEMA, "revision": revision, "sourceProgramsSha256": catalog["sourceProgramsSha256"],
                "nativeIphoneVerified": False, "boundarySemantics": "explicit review evidence, not automatic acoustic quality approval", "entries": entries}
    require(protected_inputs(root) == sources["inputHashes"], "Source changed during generation")
    for name, value in [("catalog.json", catalog), ("audio-manifest.json", manifest), ("source-audio.json", sources), ("existing-evidence-audit.json", audit)]:
        write_json_new(output / name, value)
    return verify(root, revision)


def verify(root, revision):
    root = Path(root).resolve()
    output = revision_path(root, revision)
    catalog, manifest, sources = [read_json(output / name) for name in ["catalog.json", "audio-manifest.json", "source-audio.json"]]
    require(catalog["schema"] == CATALOG_SCHEMA and manifest["schema"] == AUDIO_SCHEMA, "Wrong revision schemas")
    require(catalog.get("legacyProgressIdsChanged") is False and manifest.get("nativeIphoneVerified") is False, "Pipeline cannot claim progress migration/device verification")
    baseline = make_catalog(root, sources, revision)
    require(catalog["revision"] == manifest["revision"] == revision and manifest["sourceProgramsSha256"] == baseline["sourceProgramsSha256"], "Revision/source mismatch")
    # Reviewed KO can differ; every identity, Japanese span and parent must match regenerated source.
    actual = [{k: v for k, v in s.items() if k not in ["ko", "koStatus", "koEvidence"]} for s in catalog["sentences"]]
    expected = [{k: v for k, v in s.items() if k not in ["ko", "koStatus"]} for s in baseline["sentences"]]
    require(actual == expected and catalog["paragraphs"] == baseline["paragraphs"] and catalog["programs"] == baseline["programs"], "Catalog source identities/spans differ")
    audio = {r["key"]: r for r in sources["entries"]}
    for row in audio.values():
        raw = inside(root, row["file"]).read_bytes()
        require(raw and digest(raw) == row["sha256"] and len(raw) == row["bytes"], "Original MP3 changed")
        require(type(row["durationSeconds"]) in (int, float) and math.isfinite(row["durationSeconds"]) and row["durationSeconds"] > 0, "Invalid stored source duration")
    require(len(manifest["entries"]) == len(actual), "Manifest sentence coverage mismatch")
    seen, ready, mapped = set(), 0, 0
    windows = {}
    parents = {p["id"]: p for p in catalog["paragraphs"]}
    for sentence, entry in zip(catalog["sentences"], manifest["entries"]):
        sid = sentence["id"]
        require(entry["sentenceId"] == sid and sid not in seen and entry["jaSha256"] == sentence["jaSha256"], "Manifest identity/order mismatch")
        seen.add(sid)
        require(entry["sourceAudioKey"] == sentence["paragraphRef"] and entry["sourceAudioSha256"] == audio[sentence["paragraphRef"]]["sha256"], "Manifest source audio mismatch")
        if sentence["ko"] is None:
            require(sentence["koStatus"] == "pending_sentence_mapping", "Null KO must be pending")
        else:
            proof = sentence.get("koEvidence", {})
            require(sentence["koStatus"] == "reviewed_sentence_mapping" and proof.get("reviewer") and
                    re.fullmatch(r"[0-9a-f]{64}", proof.get("inputSha256", "")) and isinstance(sentence["ko"], str) and sentence["ko"].strip(), "KO lacks review provenance")
            parent = parents[sentence["paragraphRef"]]
            require(len(split_ja(parent["ja"])) == 1 or sentence["ko"].strip() != parent["ko"].strip(), "Duplicated paragraph Korean")
            mapped += 1
        bound = entry["alignment"]
        if bound is not None:
            start, end = bound.get("startSeconds"), bound.get("endSeconds")
            require(all(type(t) in (int, float) and math.isfinite(t) for t in [start, end]) and
                    0 <= start < end <= audio[sentence["paragraphRef"]]["durationSeconds"], "Stored boundary invalid")
            proof = bound.get("evidence", {})
            require(proof.get("method") in ["human-reviewed-forced-alignment", "human-annotated-boundaries"] and proof.get("reviewed") is True and
                    all(isinstance(proof.get(k), str) and proof[k].strip() for k in ["reviewer", "reference"]) and
                    re.fullmatch(r"[0-9a-f]{64}", bound.get("inputSha256", "")), "Stored boundary review invalid")
            windows.setdefault(sentence["paragraphRef"], []).append((sentence["ordinalInParagraph"], start, end))
        if entry["status"] == "ready":
            require(entry["pending"] is False and entry["playable"] is True and entry.get("alignment"), "Ready flags/evidence invalid")
            bound = entry["alignment"]
            clip = inside(output, entry["file"])
            require(clip.is_relative_to((output / "clips").resolve()), "Clip outside independent clips folder")
            info = inspect_wav(clip, bound["endSeconds"] - bound["startSeconds"])
            require(all(entry[k] == v for k, v in info.items()), "Clip hash/metadata mismatch")
            ready += 1
        else:
            require(entry["status"] in ["pending_alignment", "pending_extraction"] and entry["pending"] is True and entry["playable"] is False, "Pending flags invalid")
            require(all(entry[k] is None for k in ["file", "sha256", "bytes", "durationSeconds"]), "Pending audio must not pretend a clip exists")
            require((entry["alignment"] is None) == (entry["status"] == "pending_alignment"), "Pending boundary status mismatch")
    for rows in windows.values():
        ordered = sorted(rows)
        require(all(b[1] >= a[2] for a, b in zip(ordered, ordered[1:])), "Stored boundaries overlap/reverse")
    allowed = {"catalog.json", "audio-manifest.json", "source-audio.json", "existing-evidence-audit.json"}
    expected_clips = {e["file"] for e in manifest["entries"] if e["file"]}
    require({p.relative_to(output).as_posix() for p in output.rglob("*") if p.is_file()} == allowed | expected_clips, "Unmanifested files in revision")
    return {"revision": revision, "programs": len(catalog["programs"]), "paragraphs": len(catalog["paragraphs"]),
            "sentences": len(actual), "sourceMp3Verified": len(audio), "readyAudio": ready, "pendingAudio": len(actual) - ready,
            "mappedKorean": mapped, "pendingKorean": len(actual) - mapped, "sourceProtected": True, "status": "PASS"}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["build", "verify"])
    parser.add_argument("--root", type=Path, default=ROOT)
    parser.add_argument("--revision", default="n2-sentences-r1")
    parser.add_argument("--production", type=Path)
    parser.add_argument("--alignment", type=Path)
    parser.add_argument("--translations", type=Path)
    parser.add_argument("--extract", action="store_true")
    parser.add_argument("--ffmpeg", type=Path)
    args = parser.parse_args()
    if args.command == "build":
        parser.error("--production is required for source manifest/evidence inventory") if args.production is None else None
        result = build(args.root, args.production, args.revision, args.alignment, args.translations, args.extract, args.ffmpeg)
    else:
        require(not any([args.production, args.alignment, args.translations, args.extract, args.ffmpeg]), "Verify is read-only; generation options forbidden")
        result = verify(args.root, args.revision)
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
