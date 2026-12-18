---
title: "Real GitHub stats without made-up numbers"
date: 2026-12-17
tags: [GitHub, Data, Next.js]
description: "How to collect profile stats at build time: the REST API, the contribution calendar, and honest empty states instead of demo data."
tldr: "Stats should not be decoration. A pre-build script fetches public GitHub data, and the interface honestly shows zeros too."
---

Demo dashboards love impressive numbers that do not exist. For a personal site that is a bad idea: the numbers should be verifiable.

## What you can get without a token

The GitHub REST API exposes the public profile and repositories:

- `GET /users/{user}`: name, followers, sign-up date;
- `GET /users/{user}/repos`: repositories, languages, stars, forks;
- `GET /search/issues?q=author:{user}+is:pr+is:merged`: merged pull requests.

The REST API does not expose the contribution calendar, but the public `/users/{user}/contributions` page contains a table with dates and tooltips like "3 contributions on ...". A small parser turns it into an array of weeks and days. A token is optional, but it raises rate limits.

## Build time instead of browser requests

The script runs before `next build` and writes `src/data/github.json`. The page then imports the JSON directly: no API route, no waiting, no flashing skeletons.

If a request fails, the script keeps the previous file. Showing yesterday's data beats breaking the build.

## Zeros are data too

A new account may have 0 repositories, 0 stars and a single calendar entry. The interface should still make sense: empty states explain that data appears automatically once projects are published. No invented projects and no invented stats.
