#!/bin/sh
# Pre-publish sweep over tracked files: secrets, private details, banned wording. Exits 1 on any hit.
cd "$(dirname "$0")/.."
files=$(git ls-files | grep -v -e '^package-lock.json$' -e '^scripts/scan.sh$' -e '\.docx$' -e '\.pdf$')
bad=0
check() { # name, pattern, [allowed pattern]
  hits=$(echo "$files" | tr '\n' '\0' | xargs -0 grep -n -I -E -e "$2" 2>/dev/null | grep -v -E -e "${3:-^$}")
  if [ -n "$hits" ]; then echo "== $1"; echo "$hits"; bad=1; fi
}
check "possible secret" 'sk-ant-[A-Za-z0-9_-]{8,}|sk-[A-Za-z0-9]{32,}|gh[pousr]_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY|xox[baprs]-[A-Za-z0-9-]{10,}|eyJ[A-Za-z0-9_-]{20,}\.eyJ'
check "key assigned a value" '(API_KEY|SECRET|TOKEN|PASSWORD)[A-Z_]*[[:space:]]*=[[:space:]]*[A-Za-z0-9/+_-]{12,}'
check "email outside example domains" '[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+\.)+(com|net|org|io|cloud|ai|co)\b' '@example\.(com|org|net)|noreply@anthropic\.com|hello@openjetty\.ai'
check "phone number outside the 555-01xx range" '\(?[2-9][0-9]{2}\)?[ .-][0-9]{3}[ .-][0-9]{4}'
check "private path or host" '/Users/|OpenJettyV2|OpenJetty-secrets|railway\.app|supabase\.co'
check "wording from the source app" '[Rr]ealtor|[Bb]roker|[Tt]enant|[Ll]andlord|[Ll]essee|\bLOI\b|real estate'
check "em dash" '—'
check "banned phrase" '[Ss]mall business'
[ $bad -eq 0 ] && echo "scan clean: $(echo "$files" | wc -l | tr -d ' ') files" || exit 1
