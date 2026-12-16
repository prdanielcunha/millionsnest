# Public product preview provenance
MusicScale production revision 54c0b536e530610652629c8b60be79800de23900.
The six files below are copied from the actual application. Relative imports use the Hub's .js convention; the chord renderer uses isolated translations copied from the app. The TablatureSetup interface is the corresponding source type only. No Firebase, API, auth or live data integration.
- utils/chordEngine.ts: 70839ad7acc72290b10d39a93c804b0b57fe1d63
- utils/tablatureTranspose.ts: 862375380ae286a652d6f35a7b4af26d84494115
- utils/chordDocumentNormalizer.ts: 2359e1f9664d7f339caf6fb65dae0ac787493675
- components/common/MusicalNote.tsx: 9bf6e64fc38f73ca4256d56d6cc10673ad529cdb
- components/common/Button.tsx: ace84eabe8d336e66185651b59fb5d2f49c683c6
- components/songs/ChordsRenderer.tsx: 27d09e145a00053634706d8920b56bb0f64d9eba

When MusicScale changes, re-sync the modules and run the preview contract. Never substitute a decorative chord renderer.
