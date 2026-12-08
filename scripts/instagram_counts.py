#!/usr/bin/env python3
"""Write instagram.json from the Instagram Graph API.

The access token is read from INSTAGRAM_ACCESS_TOKEN. It is never printed
and never written into the repository. If the variable is empty, this
script leaves instagram.json alone and exits successfully.
"""

import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

HANDLE = "alexguti_nature"
PROFILE = "https://www.instagram.com/alexguti_nature/"
OUT = Path("instagram.json")
API = "https://graph.instagram.com/v25.0"
TOKEN_ENV = "INSTAGRAM_ACCESS_TOKEN"


def log(message):
    print(message, flush=True)


def token_value():
    return os.environ.get(TOKEN_ENV, "").strip()


def redact(text, token):
    if token and token in text:
        return text.replace(token, "[redacted]")
    return text


def graph_get(path, fields, token, extra=None):
    params = {"fields": fields, "access_token": token}
    if extra:
        params.update(extra)
    url = API + path + "?" + urllib.parse.urlencode(params)
    request = urllib.request.Request(url, headers={"User-Agent": "gutiguti1-readme"})
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return json.load(response)
    except urllib.error.HTTPError as exc:
        body = redact(exc.read().decode("utf-8", "replace"), token)
        message = body
        try:
            message = json.loads(body).get("error", {}).get("message") or body
        except json.JSONDecodeError:
            pass
        raise SystemExit("Instagram Graph API HTTP %s: %s" % (exc.code, redact(str(message), token)))


def user_record(payload):
    if isinstance(payload, dict) and isinstance(payload.get("data"), list) and payload["data"]:
        first = payload["data"][0]
        if isinstance(first, dict):
            return first
    if isinstance(payload, dict):
        return payload
    return {}


def build_payload(user, media_items):
    username = user.get("username") if isinstance(user, dict) else None
    if not isinstance(username, str) or username.lower() != HANDLE:
        shown = username if isinstance(username, str) and username else "unknown"
        raise SystemExit("Token is for @%s, not @%s. instagram.json was not changed." % (shown, HANDLE))
    followers = user.get("followers_count")
    if isinstance(followers, bool) or not isinstance(followers, int):
        raise SystemExit("Instagram Graph API did not return followers_count. instagram.json was not changed.")

    posts = []
    for item in media_items:
        if not isinstance(item, dict):
            continue
        likes = item.get("like_count")
        permalink = item.get("permalink")
        if isinstance(likes, bool) or not isinstance(likes, int):
            continue
        if not isinstance(permalink, str) or not permalink.startswith("https://www.instagram.com/"):
            continue
        post = {"permalink": permalink, "like_count": likes}
        if isinstance(item.get("timestamp"), str):
            post["timestamp"] = item["timestamp"]
        if isinstance(item.get("media_type"), str):
            post["media_type"] = item["media_type"]
        caption = item.get("caption")
        if isinstance(caption, str) and caption.strip():
            post["caption"] = caption.strip()
        posts.append(post)

    return {
        "connected": True,
        "username": HANDLE,
        "profile": PROFILE,
        "followers": followers,
        "posts": posts,
    }


def main():
    token = token_value()
    if not token:
        log("INSTAGRAM_ACCESS_TOKEN is not set. Leaving the site unchanged.")
        return 0

    user = user_record(graph_get("/me", "user_id,username,followers_count,account_type", token))
    ig_id = user.get("user_id") or user.get("id")
    if not ig_id:
        raise SystemExit("Instagram Graph API did not return a user id. instagram.json was not changed.")
    media = graph_get("/%s/media" % ig_id, "permalink,timestamp,media_type,like_count,caption", token, {"limit": "8"})
    items = media.get("data") if isinstance(media, dict) else None
    if not isinstance(items, list):
        raise SystemExit("Instagram Graph API did not return recent media. instagram.json was not changed.")

    payload = build_payload(user, items)
    previous = None
    if OUT.exists():
        try:
            previous = json.loads(OUT.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            previous = None
    if previous == payload:
        log("instagram.json already matches the Instagram Graph API response.")
        return 0
    OUT.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    log("Wrote instagram.json with %s followers and %s posts." % (payload["followers"], len(payload["posts"])))
    return 0


if __name__ == "__main__":
    sys.exit(main())
