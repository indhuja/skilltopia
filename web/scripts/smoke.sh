#!/usr/bin/env bash
# usage: smoke.sh <base>   e.g. smoke.sh https://www.coduo.co/skilltopia
# The live checks from the deploy skill's step 7, by curl. Exits non-zero if any fails.
set -uo pipefail
B=${1:-}; B=${B%/}
[ -n "$B" ] || { echo "usage: $0 <base>"; exit 2; }
FAIL=0
ok(){ echo "ok   $1"; }
no(){ echo "FAIL $1"; FAIL=1; }
code(){ curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$@"; }
for p in "" /blog \
  /blog/installing-skills-without-folder-juggling /blog/one-skill-many-agents /blog/project-scoped-skills \
  /blog/reading-a-skill-before-you-trust-it /blog/why-agent-skills-need-a-home \
  /privacy /resources /sitemap.xml /rss.xml /llms.txt; do
  c=$(code "$B$p"); [ "$c" = 200 ] && ok "200 $B$p" || no "$B$p answered $c"
done
for u in "$B" "$B/"; do
  c=$(code -L --max-redirs 5 "$u"); [ "$c" = 200 ] && ok "no redirect loop $u" || no "$u ends on $c (redirect loop?)"
done
C=https://www.coduo.co/${B##*/}  # the canonical is www, whichever host serves the page
grep -qF "<link rel=\"canonical\" href=\"$C\"" <(curl -s --max-time 20 "$B") && ok "canonical $C" || no "home has no canonical $C"
ct=$(curl -sI --max-time 20 "$B/rss.xml" | tr -d '\r' | awk -F': ' 'tolower($1)=="content-type"{print $2}')
[[ $ct == application/rss+xml* ]] && ok "rss is $ct" || no "rss content-type is '$ct'"
priv=$(curl -s --max-time 20 "$B/sitemap.xml" | grep -oE '<loc>[^<]*/(account|checkout|auth|api)(/[^<]*)?</loc>')
[ -z "$priv" ] && ok "sitemap lists no private page" || no "sitemap lists $priv"
exit $FAIL
