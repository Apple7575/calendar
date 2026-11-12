"""Small local fixtures only; no original audio edits, network, ASR or model loading."""
import argparse
import copy
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
import wave

import pipeline as p

FFMPEG = None


class PipelineTest(unittest.TestCase):
    def setUp(self):
        # Retain our disposable fixtures rather than deleting files under the user's no-delete rule.
        self.root = Path(tempfile.mkdtemp(prefix="ethan-radio-sentences-test-"))
        self.prod = self.root / "production"
        self.prod.mkdir()
        self.audio = self.root / "assets/radio/n2-01/001.fixture.wav"
        self.audio.parent.mkdir(parents=True)
        with wave.open(str(self.audio), "wb") as wav:
            wav.setparams((1, 2, 24000, 24000, "NONE", "not compressed"))
            wav.writeframes(b"\x10\x00\xf0\xff" * 12000)
        self.source = {"programs": [{"id": "n2-01", "level": "N2", "title": "fixture only", "sentences": [
            {"id": 1, "audio": "n2-01/001", "ja": "甲です。乙です。", "ko": "문단 전체의 뜻이에요."}]}]}
        self.programs = self.root / "assets/radio/n2-programs.json"
        self.programs.write_text(json.dumps(self.source, ensure_ascii=False), encoding="utf-8")
        (self.root / "assets/radio/n2RadioAudio.ts").write_text("// immutable fixture map\n", encoding="utf-8")
        self.rows = [{"key": "n2-01/001", "file": self.audio.relative_to(self.root).as_posix(), "sha256": p.digest(self.audio.read_bytes()),
                      "bytes": self.audio.stat().st_size, "duration": 1.0, "payload": {"input": self.source["programs"][0]["sentences"][0]["ja"]}}]
        self.input = self.prod / "audio-manifest.json"
        self.input.write_text(json.dumps(self.rows), encoding="utf-8")
        self.sources = p.source_snapshot(self.root, self.input)
        self.catalog = p.make_catalog(self.root, self.sources, "n2-sentences-test")

    def reviewed(self, rows, schema=p.BOUNDARY_SCHEMA, name="review.json"):
        path = self.root / name
        p.write_json_new(path, {"schema": schema, "sourceProgramsSha256": self.catalog["sourceProgramsSha256"], "entries": rows})
        return path

    def boundary(self, index=0, start=0, end=.4):
        s = self.catalog["sentences"][index]
        return {"sentenceId": s["id"], "ja": s["ja"], "jaSha256": s["jaSha256"], "sourceAudioSha256": self.rows[0]["sha256"],
                "startSeconds": start, "endSeconds": end,
                "evidence": {"method": "human-annotated-boundaries", "reviewed": True, "reviewer": "unit fixture", "reference": "synthetic fixture only"}}

    def test_period_split_retains_quotes_and_exact_offsets(self):
        text = " 「甲。」乙。\n末尾"
        parts = p.split_ja(text)
        self.assertEqual([s[2] for s in parts], ["「甲。」", "乙。", "末尾"])
        for begin, end, part in parts:
            self.assertEqual(text[begin:end], part)
        self.assertEqual(len(p.split_ja("本当？でも続く。")), 1)  # only 。 is a boundary

    def test_ids_are_content_based_not_revision_or_neighbor_ordinal(self):
        old_ids = {s["id"] for s in self.catalog["sentences"]}
        self.source["programs"][0]["sentences"][0]["ja"] = "前置き。甲です。乙です。"
        self.programs.write_text(json.dumps(self.source, ensure_ascii=False), encoding="utf-8")
        updated = copy.deepcopy(self.sources)
        updated["inputHashes"] = p.protected_inputs(self.root)
        updated["entries"][0]["jaSha256"] = p.digest(self.source["programs"][0]["sentences"][0]["ja"].encode())
        new = p.make_catalog(self.root, updated, "n2-sentences-next")
        self.assertTrue(old_ids.issubset({s["id"] for s in new["sentences"]}))

    def test_duplicate_text_gets_distinct_deterministic_occurrence(self):
        self.source["programs"][0]["sentences"][0]["ja"] = "同じ。同じ。"
        self.programs.write_text(json.dumps(self.source, ensure_ascii=False), encoding="utf-8")
        self.sources["inputHashes"] = p.protected_inputs(self.root)
        self.sources["entries"][0]["jaSha256"] = p.digest("同じ。同じ。".encode())
        rows = p.make_catalog(self.root, self.sources, "n2-sentences-test")["sentences"]
        self.assertEqual(rows[1]["id"], rows[0]["id"] + ".r2")

    def test_pending_revision_has_no_phantom_files_or_copied_korean(self):
        before = p.protected_inputs(self.root), p.digest(self.audio.read_bytes())
        result = p.build(self.root, self.prod, "n2-sentences-test")
        self.assertEqual((result["sentences"], result["pendingAudio"], result["pendingKorean"], result["readyAudio"]), (2, 2, 2, 0))
        catalog = p.read_json(p.revision_path(self.root, "n2-sentences-test") / "catalog.json")
        self.assertEqual([s["ko"] for s in catalog["sentences"]], [None, None])
        self.assertEqual(catalog["paragraphs"][0]["ko"], "문단 전체의 뜻이에요.")
        self.assertEqual(before, (p.protected_inputs(self.root), p.digest(self.audio.read_bytes())))
        with self.assertRaisesRegex(ValueError, "never overwrite"):
            p.build(self.root, self.prod, "n2-sentences-test")

    def test_protected_map_and_audio_hash_changes_are_rejected(self):
        self.audio.write_bytes(b"tampered fixture")
        with self.assertRaisesRegex(ValueError, "hash/size"):
            p.source_snapshot(self.root, self.input)
        (self.root / "assets/radio/n2RadioAudio.ts").write_text("changed", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "Protected source"):
            p.make_catalog(self.root, self.sources, "n2-sentences-test")

    def test_unknown_stale_duplicate_or_unreviewed_alignment_never_runs_ffmpeg(self):
        changes = [{"sentenceId": "unknown"}, {"ja": "違う。"}, {"jaSha256": "0" * 64}, {"sourceAudioSha256": "0" * 64},
                   {"evidence": {"method": "silence", "reviewed": True}}, {"evidence": {"method": "uniform", "reviewed": True}},
                   {"evidence": {"method": "human-annotated-boundaries", "reviewed": False}}]
        for index, change in enumerate(changes):
            row = self.boundary()
            row.update(change)
            file = self.reviewed([row], name=f"bad-{index}.json")
            with self.subTest(change=change), patch.object(p.subprocess, "run") as run, self.assertRaises(ValueError):
                p.build(self.root, self.prod, f"n2-sentences-bad-{index}", alignment=file, extract=True, ffmpeg=FFMPEG)
            run.assert_not_called()
        with self.assertRaisesRegex(ValueError, "duplicate"):
            p.boundaries(self.catalog, self.sources, self.reviewed([self.boundary(), self.boundary()], name="duplicate.json"))

    def test_nonfinite_bool_out_of_range_and_overlapping_windows_rejected(self):
        for index, (start, end) in enumerate([(float("nan"), .4), (0, float("inf")), (False, .4), (-.1, .4), (.6, .4), (0, 1.1)]):
            with self.subTest(start=start, end=end), self.assertRaises(ValueError):
                p.boundaries(self.catalog, self.sources, self.reviewed([self.boundary(start=start, end=end)], name=f"time-{index}.json"))
        with self.assertRaisesRegex(ValueError, "overlap"):
            p.boundaries(self.catalog, self.sources, self.reviewed([self.boundary(), self.boundary(1, .3, .7)], name="overlap.json"))

    def test_reviewed_window_without_extraction_is_still_pending(self):
        result = p.build(self.root, self.prod, "n2-sentences-test", alignment=self.reviewed([self.boundary()]))
        self.assertEqual((result["readyAudio"], result["pendingAudio"]), (0, 2))
        rows = p.read_json(p.revision_path(self.root, "n2-sentences-test") / "audio-manifest.json")["entries"]
        self.assertEqual([r["status"] for r in rows], ["pending_extraction", "pending_alignment"])

    def test_explicit_ko_mapping_requires_review_and_rejects_paragraph_clone(self):
        sentence = self.catalog["sentences"][0]
        row = {"sentenceId": sentence["id"], "jaSha256": sentence["jaSha256"], "ko": "문단 전체의 뜻이에요.", "reviewed": True, "reviewer": "fixture"}
        with self.assertRaisesRegex(ValueError, "Do not copy"):
            p.apply_translations(self.catalog, self.reviewed([row], p.TRANSLATION_SCHEMA, "clone.json"))
        row["ko"] = "첫 문장 뜻이에요."
        p.apply_translations(self.catalog, self.reviewed([row], p.TRANSLATION_SCHEMA, "exact.json"))
        self.assertEqual(self.catalog["sentences"][1]["ko"], None)
        self.assertEqual(self.catalog["sentences"][0]["koStatus"], "reviewed_sentence_mapping")

    def test_unsafe_paths_and_existing_json_cannot_overwrite(self):
        for path in ["../source.mp3", "assets/../../outside", "assets\\radio\\file"]:
            with self.subTest(path=path), self.assertRaises(ValueError):
                p.inside(self.root, path)
        with self.assertRaises(ValueError):
            p.revision_path(self.root, "../../n2")
        with self.assertRaises(FileExistsError):
            p.write_json_new(self.input, [])

    def test_verify_detects_phantom_pending_audio_and_original_changes(self):
        p.build(self.root, self.prod, "n2-sentences-test")
        folder = p.revision_path(self.root, "n2-sentences-test")
        manifest = p.read_json(folder / "audio-manifest.json")
        manifest["entries"][0]["file"] = "clips/fake.wav"
        (folder / "audio-manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "pretend"):
            p.verify(self.root, "n2-sentences-test")

    def test_spotcheck_asr_text_is_inventory_not_alignment(self):
        p.write_json_new(self.prod / "asr-spotcheck.json", [{"transcript": "fixture", "text_similarity": 1}])
        p.write_json_new(self.prod / "single-asr.json", {"transcript": "fixture", "text_similarity": 1})
        result = p.audit_existing(self.prod)
        self.assertEqual(result["count"], 2)
        self.assertTrue(all(not row["acceptedAsSentenceBoundaries"] and not row["timingKeysPresent"] for row in result["files"]))

    def test_actual_fixture_clip_is_new_decoded_wav_with_approved_duration(self):
        if not FFMPEG:
            self.skipTest("Explicit existing FFmpeg not supplied")
        before = self.audio.read_bytes()
        result = p.build(self.root, self.prod, "n2-sentences-test", alignment=self.reviewed([self.boundary()]), extract=True, ffmpeg=FFMPEG)
        self.assertEqual((result["readyAudio"], result["pendingAudio"]), (1, 1))
        self.assertEqual(self.audio.read_bytes(), before)
        entry = p.read_json(p.revision_path(self.root, "n2-sentences-test") / "audio-manifest.json")["entries"][0]
        self.assertEqual(entry["frames"], 9600)
        self.assertTrue(entry["playable"])
        self.assertEqual(p.verify(self.root, "n2-sentences-test")["readyAudio"], 1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(add_help=False)
    parser.add_argument("--ffmpeg")
    args, rest = parser.parse_known_args()
    FFMPEG = args.ffmpeg
    unittest.main(argv=[sys.argv[0]] + rest)
