# Alexander Gutierrez

Personal site published with GitHub Pages from the root of the default branch.

Live site: https://gutiguti1.github.io/README/

- [Overview](https://gutiguti1.github.io/README/)
- [Resume](https://gutiguti1.github.io/README/resume.html)
- [Books](https://gutiguti1.github.io/README/books.html)
- [Photography](https://gutiguti1.github.io/README/photography.html)
- [Portfolio](https://gutiguti1.github.io/README/portfolio/)

The photography page links to https://www.instagram.com/alexguti_nature/ and reads follower and like counts from `instagram.json`. A GitHub Action fills that file from the Instagram Graph API when the repository secret `INSTAGRAM_ACCESS_TOKEN` is set. The secret’s value is not stored in this repository. If the secret is absent, the action leaves the site unchanged.

The photography gallery shows smaller copies of each original photo. After adding an original under `assets/photos/`, run `python3 scripts/photo_sizes.py assets/photos/macro/new-photo.jpg` and paste the line it prints into `photography.html`.
