"""Writes data.json for the panels and the contributions GIF from GitHub's GraphQL API.

    GITHUB_TOKEN=... python3 fetch_data.py LOGIN OUT.json

- calendar: the contribution calendar of the last year (the one on the profile page), padded at the
  front to a Sunday because the pond lays out one column per Sunday-first week
- public_repos, stars: public repositories the user owns, forks left out
- repos: commits per repository in the same last year as the calendar
Fails loudly on any error or implausible answer, so the workflow keeps the last good files."""
import datetime as dt, json, os, sys, urllib.request

API = "https://api.github.com/graphql"


def gql(query, **variables):
    req = urllib.request.Request(API, json.dumps({"query": query, "variables": variables}).encode(),
                                 {"Authorization": f"bearer {os.environ['GITHUB_TOKEN']}", "Content-Type": "application/json",
                                  "User-Agent": "profile-readme-generator"})
    with urllib.request.urlopen(req, timeout=60) as r:
        res = json.load(r)
    if res.get("errors"):
        raise SystemExit(f"GraphQL errors: {res['errors']}")
    return res["data"]


def main():
    login, out = sys.argv[1], sys.argv[2]
    u = gql("""query($login: String!) { user(login: $login) {
        contributionsCollection {
            contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
            commitContributionsByRepository(maxRepositories: 100) { repository { name } contributions { totalCount } } }
        repositories(ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false, first: 100) { totalCount nodes { stargazerCount } }
    } }""", login=login)["user"]
    if u is None:
        raise SystemExit(f"no user {login}")

    cal = u["contributionsCollection"]["contributionCalendar"]
    days = [d for w in cal["weeks"] for d in w["contributionDays"]]
    start = dt.date.fromisoformat(days[0]["date"])
    pad = (start.weekday() + 1) % 7  # days since the Sunday before
    counts = [0] * pad + [d["contributionCount"] for d in days]
    start -= dt.timedelta(pad)
    if len(days) < 360 or sum(counts) != cal["totalContributions"]:
        raise SystemExit(f"odd calendar: {len(days)} days, {sum(counts)} vs {cal['totalContributions']}")

    repos = {r["repository"]["name"]: r["contributions"]["totalCount"]
             for r in u["contributionsCollection"]["commitContributionsByRepository"]}
    if not repos:
        raise SystemExit("no commits found per repository")

    data = {"calendar": {"start": start.isoformat(), "counts": counts},
            "public_repos": u["repositories"]["totalCount"],
            "stars": sum(n["stargazerCount"] for n in u["repositories"]["nodes"]),
            "repos": dict(sorted(repos.items(), key=lambda kv: -kv[1]))}
    s = json.dumps(data, indent=1).replace(json.dumps(counts, indent=1).replace("\n", "\n  "), json.dumps(counts))
    with open(out, "w") as f:
        f.write(s + "\n")
    print(f"{cal['totalContributions']} contributions since {start}, {len(repos)} repositories, "
          f"{data['public_repos']} public repos, {data['stars']} stars")


if __name__ == "__main__":
    main()
