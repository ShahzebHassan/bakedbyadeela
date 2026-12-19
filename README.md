# Baked By Adeela

Floral cupcake bouquets, wedding and celebration cakes in Birmingham and the Midlands.

Website: https://bakedbyadeela.netlify.app/

## Open in Visual Studio Code
Choose File > Open Folder and select this repository folder. No npm installation is needed for the website.

## Edit and preview
- Shared layouts, content and SEO metadata: `build.py`.
- Styling: `dist/style.css`.
- Menu, gallery and enquiry interactions: `dist/app.js`.
- Original photographs and local fonts: `dist/assets/`.

Run:
```sh
python build.py
python -m http.server 4174 --directory dist
```
Open http://localhost:4174. Local preview sends real enquiries to Web3Forms unless you intercept the requests. It cannot run Netlify functions.

## Netlify deployment
Link this GitHub repository to the existing Netlify project, production branch `main`.
`netlify.toml` sets build command `python build.py`, publish directory `dist`, functions directory `netlify/functions`.
Changes to build.py regenerate automatically on a Git-connected Netlify deploy. CSS/JS edits are preserved by the generator.

### Enquiry emails

The existing form in `enquiry.html` posts directly to Web3Forms. The public access key in `build.py` selects the form. Manage the recipient in the Web3Forms dashboard and verify delivery in that inbox after changing keys.

Product links prefill the collection and design. With JavaScript enabled, the form checks for success before opening `thank-you.html` and retains entries on failure. Without JavaScript, Web3Forms handles the redirect to the live thank-you page.

### Optional live Instagram gallery
The supplied client photos remain as a linked portfolio unless the server returns authorised Instagram media. This is not yet a live feed.

Use Meta's Instagram API with Instagram Login for a professional account:
https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/get-started

The account owner must authorise a Meta app for `instagram_business_basic` and obtain the Instagram user ID and access token. Set these in Netlify's environment variables (Functions scope), not in the repository:
- INSTAGRAM_USER_ID
- INSTAGRAM_ACCESS_TOKEN
- INSTAGRAM_API_VERSION (defaults to v27.0)

Redeploy after configuration. The server function returns up to four latest images/video thumbnails; the token never reaches the browser. Responses cache for five minutes. Missing credentials, expired access, network failures and empty results preserve the original portfolio. Long-lived tokens expire; renew/refresh them through Meta before expiry. Token refresh is not automated here. No account connection or credentials are included.

## SEO and content
Unique titles/descriptions, canonical URLs, Open Graph, image alt text, Bakery structured data, robots.txt and sitemap.xml are generated. Domain changes must be updated in build.py and regenerated. Submit the sitemap in Google Search Console after domain verification. Search rankings/indexing are not guaranteed by these files.

Flavour ideas remain explicitly draft pending confirmation. Pricing, exact collection address, delivery details and fuller biography still need the owner's final input. The privacy page describes the implemented data flow and should be reviewed against the owner's final operating policy.

## Assets
All visible photography was supplied by the client. See ASSETS.md. Font licences are in dist/assets.

## Website editor

Open /studio/ and use the private editor password. Choose a page, then select Text, Photos or Prices. Search by design name. On a phone, tap Preview to check the page and Edit to return. Publish saves the selected page. Discard cancels unsaved changes. Restore original clears an individual override after publishing. Undo publish swaps the two most recent published versions of that page.

The content API stores published overrides and one prior version per page in the site-level Netlify Blobs store bakery-content. Photos are stored by digest. Only publish photos suitable for public use. Older photos can remain accessible by URL even after replacement. Sign out on shared devices. The password is never committed. To rotate it set STUDIO_KEY_SHA256 to the lowercase SHA-256 hex digest of a new random 36-character base64url password on the host. Keep the password and backups outside the repository.

The static pages remain the baseline. Browser JavaScript applies saved edits on each visit. Without JavaScript or if storage fails, the baseline appears. Field keys use original text and image filenames, so check published overrides before changing those in the build source. Layout, navigation, form handling, additional products, and page metadata still live in code.

## Moving the editor to Cloudflare Pages

1. Keep the existing host running until verification. Pause editing during the final copy. Export current overrides and active photos from the repository root to a new file outside this repository with `python studio-core/transfer.py export https://bakedbyadeela.netlify.app ../published.zip`. The archive excludes undo history. Keep the repo and original assets too.
2. Connect the repository to Cloudflare Pages. Use the same build command and output folder. Enable nodejs_compat with a current compatibility date. Bind an empty private R2 bucket as CONTENT to the production Pages Function. Use a separate bucket for previews. Set SITE_URL to the new HTTPS origin to update canonical URLs, sitemap and form redirect. Configure STUDIO_KEY_SHA256 if rotated. The shared API lives at /api/content on both hosts.
3. Restore only to a trusted HTTPS deployment you control with `python studio-core/transfer.py restore https://YOUR-PAGES-HOST ../published.zip`. Enter the destination editor password when prompted. Restore skips identical content and stops if a different destination version exists.
4. Test the new site, editor, contact form and Tawk.to domain settings before switching DNS. The optional Instagram function is Netlify-specific. The portfolio remains static unless that optional integration is ported. The Netlify deployment can stay online until the new host and content are verified.
