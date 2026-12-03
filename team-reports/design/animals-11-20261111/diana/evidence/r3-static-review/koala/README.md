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
|front|False|8006659197ae5342c01b69b257d7f5b390b979850359854000fd850e2bfcc454|
|raised_arm|False|34ffd7efe0e189ffdfed84850e8304002212ab357441c5f44907b4a5f3663ab4|
|support|True|13448aae3a17ac786d55c6759b36d6279b304ed3466470fdc10cdde56a80a215|
|prone|False|f70f1257da22cccfface60815f90f49c0214fb2dd32e20b373da194255075f42|
|quarter|True|dfeaa22207200e295efc77ac2586a7a8a59d2aac6fb933473a8c4f1930706a6b|
|side|False|f5ce2b939166dfd89bf72101891f8f4c067cc10994f96256cc51eea8e21dd5f1|
