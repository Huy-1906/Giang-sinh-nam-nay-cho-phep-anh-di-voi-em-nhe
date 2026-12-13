# Giáng sinh năm nay

Một bộ phim ngắn (~20 giây, low-poly 3D) mời bé Nhã Thy đi chơi tối 25/12:
18:00 anh qua đón → 19:00 Steak Love, tầng 5 Diamond Plaza → nhìn ra Nhà thờ Đức Bà lên đèn → câu hỏi → em viết thiệp, lưu ảnh, gửi anh qua IG.

- Static site, no build step. Three.js r170 + GSAP 3.13 (vendored in `vendor/`, licences in file headers / `three.LICENSE`).
- Music: put the song at `audio/song.mp3`. Without it the film plays silent.
- Run locally through any http server (ES modules do not load from `file://`).
- Test hooks: `?t=12` start the film at 12 s, `?freeze=1` hold that frame, `?ask=1`, `?card=1`.
- Deploy: GitHub Pages from `main`.
