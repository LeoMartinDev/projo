# Running the public demo

A demo instance is a normal projo install, with free content, where any visitor can try the web
app in one click and change nothing that would break it. You keep your own administrator account
on it and manage libraries as usual. The behaviour is specified in `PRODUCT.md` §30.

## 1. Start the server

```yaml
services:
  projo:
    image: ghcr.io/leomartindev/projo:latest
    ports:
      - '8080:8080'
    volumes:
      - ./projo-data:/data
      - ./demo-media:/media/movies:ro
    environment:
      - TRUST_PROXY=true # behind a reverse proxy (Caddy, Traefik, NPM)
      - DEMO_ACCOUNT=demo
    stop_grace_period: 30s
    restart: unless-stopped
```

`DEMO_ACCOUNT` is the username of the account visitors sign in with. Leave it out and nothing of
the demo exists: the login page shows the form alone and `POST /auth/demo` is 404.

Open `http://<your-machine>:8080` and run the first-launch wizard: that account (`leo` here) is
the administrator. Add a free TMDB API key in **Administration → Settings → Metadata** so that
files get identified.

## 2. Add a library of free films

The Blender open movies are free to share (Creative Commons Attribution; each film's page states
its licence, and they ask for attribution). Put them in H.264/AAC MP4 so that visitors play them
directly, without transcoding:

```
demo-media/
  Big Buck Bunny (2008).mp4
  Sintel (2010).mp4
  Tears of Steel (2012).mp4
  Cosmos Laundromat (2015).mp4
  Spring (2019).mp4
  Charge (2022).mp4
```

In **Administration → Libraries**, add `/media/movies` as a Movies library. The names above
follow projo's naming rules (`Title (year)`), so TMDB finds each film.

### Where to get the films

Cosmos Laundromat, Spring and Charge are MP4 (H.264 High, yuv420p, AAC) as published:

```bash
cd demo-media
curl -L -o "Cosmos Laundromat (2015).mp4" \
  https://video.blender.org/download/web-videos/f507dfdc-e73e-45a4-9778-d758cbe1ce96-804.mp4
curl -L -o "Spring (2019).mp4" \
  https://video.blender.org/download/web-videos/3d95fb3d-c866-42c8-9db1-fe82f48ccb95-804.mp4
curl -L -o "Charge (2022).mp4" \
  https://video.blender.org/download/web-videos/04da454b-9893-4184-98f3-248d00625efe-1080.mp4
```

Big Buck Bunny, Sintel and Tears of Steel are published as archives on Blender's mirror
(`https://ftp.nluug.nl/pub/graphics/blender/demo/movies/`): unzip them, then convert to MP4
(H.264 + AAC, `+faststart` so the browser can start playing before the whole file is read):

```bash
# Big Buck Bunny: already H.264/AAC in MP4
curl -LO https://ftp.nluug.nl/pub/graphics/blender/demo/movies/BBB/bbb_sunflower_1080p_30fps_normal.mp4.zip
unzip bbb_sunflower_1080p_30fps_normal.mp4.zip
mv bbb_sunflower_1080p_30fps_normal.mp4 "Big Buck Bunny (2008).mp4"

# Sintel: MKV (H.264, AAC) → MP4, streams copied, no re-encoding
curl -LO https://ftp.nluug.nl/pub/graphics/blender/demo/movies/Sintel.2010.1080p.mkv.zip
unzip Sintel.2010.1080p.mkv.zip
ffmpeg -i Sintel.2010.1080p.mkv -map 0:v:0 -map 0:a:0 -c copy -movflags +faststart "Sintel (2010).mp4"

# Tears of Steel: MOV (H.264, AAC) → MP4, streams copied
curl -LO https://ftp.nluug.nl/pub/graphics/blender/demo/movies/ToS/tears_of_steel_1080p.mov.zip
unzip tears_of_steel_1080p.mov.zip
ffmpeg -i tears_of_steel_1080p.mov -map 0:v:0 -map 0:a:0 -c copy -movflags +faststart "Tears of Steel (2012).mp4"
```

Check a file before trusting it (the first video stream and the first audio stream are the ones
kept):

```bash
ffprobe -v error -show_entries stream=codec_type,codec_name,pix_fmt -of compact "Sintel (2010).mp4"
```

Tears of Steel ships subtitles (French and English among them) on the same mirror, in
`ToS/subtitles/`. Put a file next to the film with the same base name and a language suffix
(`Tears of Steel (2012).fr.srt`, `Tears of Steel (2012).en.srt`) and projo offers it in the player.

## 3. Create the demo account

The demo account is an ordinary account with the role **user**. Create it with an invitation, as
for any member of a household:

1. **Administration → Accounts → Invite**, then open the link in a private window.
2. Choose the username `demo` (the one `DEMO_ACCOUNT` names) and a password nobody needs to know.
3. Create its first profile.

Then restart the container: the server reads `DEMO_ACCOUNT` at startup and resolves the account
once.

```bash
docker compose restart projo
```

If the account does not exist, is an administrator or is disabled, the server logs
`demo mode off: DEMO_ACCOUNT cannot be the demo account` with the reason, and starts with demo
mode off.

## 4. Two profiles, French and English

The account needs two profiles, without a PIN, so that visitors land on "Who's watching?" and see
both interface languages:

- one in French (interface language **Français**),
- one in English (interface language **English**).

Sign in as the administrator, open **Administration → Accounts**, then the demo account, and
**Add a profile** for the second one. Leave the PIN empty on both.

## 5. Check it

```bash
curl -s https://demo.example.com/health
# {"status":"ok","version":"…","runtime":"…","demo":true}
```

- Open the login page: **Try the demo** sits above the usual form, which stays for you.
- Click it: the session opens on the demo account and the banner "projo demo — install it at
  home" shows on every page but the player.
- Account settings, profile management and "Connect a device" are hidden. A request that still
  tries them is refused with `403 demo/read_only`; any other account, yours included, is not
  restricted in any way.

## Operating notes

- The demo account is read-only, not its data: visitors share its progress, "My list" and
  profiles. Reset them when you want, by hand, from the administration.
- Visitors' sessions stay open for 30 days unless you revoke them (Accounts → the demo account).
- `POST /auth/demo` is rate limited like a login (10 attempts per 15 minutes per IP).
- Changing the role of the demo account, disabling it or deleting it turns the one-click
  sign-in off at once; the sessions already opened stay read-only until they expire.
- The desktop and mobile apps keep working against a demo server, with their own sign-in.
