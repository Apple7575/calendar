# R3 static fixes - REVIEW PENDING

R2 and all seven June-confirmed static SVGs preserved. No new animation or transition.

[Light poses](keyposes-light.png) / [Dark poses](keyposes-dark.png) / [Static viewer](preview.html)

[Before-after light](r2-r3-comparison-light.png) / [Before-after dark](r2-r3-comparison-dark.png)

[Support versus prone](support-prone-light.png) / [96px light](small-96px-light.png) / [96px dark](small-96px-dark.png)

[Joint/occlusion diagnostics](diagrams.html) / [Coordinates](landmarks.json)

S1/S2: original-color 1.8px partial forearm boundaries from shoulder to elbow/wrist, with unchanged joined chest and floor contact. S3/S4: entire far upper arm and paw sit behind solid torso at this view; diagnostic ghost shows attachment. S5 alpaca: near ear drawn in front of crown bulk; only basal seam wool-covered. Far ear stays hidden.

These are static drawings. Coordinates are static design landmarks, not animated parent/pivot implementation. Alpha connectivity does not establish visual approval. June then Diana review required. Native iPhone not verified.

|Pose|Changed|SVG SHA256|
|---|---|---|
|front|False|5634c8ec5ef2fcb2ac7818c651874f8ea4b33978be4098ca9b82bb1e2818dadc|
|raised_arm|False|190a5f2e59a574e0eb9795d4510b6760b3a163b7625eb6c02f19aefe5a753363|
|support|True|1ecca0ee29526864d6c280a26c9c9db5f91a0913cd287134b4c95f5a480080cd|
|prone|False|277091b25ef988f560992fdc69b7888cae9e41818cc1326d51f108182c961f3a|
|quarter|True|352134f2bddf03f8a6ca1a34742b4fd888cf1dbe75022ce6cef299b8f1d7aa59|
|side|True|136ede158b8d24e8576bb02f70ae1944bd4d9aab70452ff26f1eccf94ab52d20|
