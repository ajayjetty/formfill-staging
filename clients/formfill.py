"""A small client for FormFill's web server (docs/API.md). Python 3.9 or later, nothing to install.

    from formfill import FormFill
    ff = FormFill("http://127.0.0.1:4173", key="ffk_...")
    answer = ff.fill("loan-agreement", {"full_name": "Ada Example"}, source="members.csv, row 2")
    open("out.docx", "wb").write(ff.download("loan-agreement", answer["files"]["docx"]))

Each request is tried once. A refusal raises ServerRefused with the server's own words.
"""
import json
import urllib.error
import urllib.parse
import urllib.request


class ServerRefused(Exception):
    """The server refused a request: its own words, and the status it gave."""

    def __init__(self, message, status):
        super().__init__(message)
        self.status = status


class FormFill:
    def __init__(self, server, key=None, timeout=120):
        self.server = server.rstrip("/")
        self.key = key
        self.timeout = timeout

    def _ask(self, method, path, body=None):
        headers = {}
        if self.key:
            headers["Authorization"] = "Bearer " + self.key
        if isinstance(body, (bytes, bytearray)):
            headers["Content-Type"] = "application/octet-stream"
        elif body is not None:
            headers["Content-Type"] = "application/json"
            body = json.dumps(body).encode("utf-8")
        request = urllib.request.Request(self.server + "/api/" + path, data=body, headers=headers, method=method)
        try:
            with urllib.request.urlopen(request, timeout=self.timeout) as answer:
                return answer.read()
        except urllib.error.HTTPError as refused:
            said = refused.read().decode("utf-8", "replace")
            try:
                said = json.loads(said)["error"]
            except (ValueError, KeyError, TypeError):
                pass  # not FormFill's own answer (a proxy's page, say): its text is passed on as it is
            raise ServerRefused(said, refused.code) from None

    def _json(self, method, path, body=None):
        return json.loads(self._ask(method, path, body))

    @staticmethod
    def _form(form_id):
        return "forms/" + urllib.parse.quote(form_id, safe="")

    def forms(self):
        """The forms on file."""
        return self._json("GET", "forms")

    def get(self, form_id):
        """One form, and what stands between its map and a yes."""
        return self._json("GET", self._form(form_id))

    def add(self, file, file_name, name=None):
        """Put a Word or PDF form on file. `file` is its bytes."""
        query = {"fileName": file_name}
        if name:
            query["name"] = name
        return self._json("POST", "forms?" + urllib.parse.urlencode(query), file)

    def set_map(self, form_id, links, rules=None):
        """Set links, and clause rules when given. Any change clears the yes."""
        body = {"links": links}
        if rules is not None:
            body["rules"] = rules
        return self._json("PUT", self._form(form_id) + "/map", body)

    def confirm(self, form_id):
        """Say yes to the map as it stands."""
        return self._json("POST", self._form(form_id) + "/confirm", {})

    def fill(self, form_id, record, source="a program", **options):
        """Fill the form for one record. Options: pdf, flatten, dateLocale."""
        body = {"records": {"name": source, "rows": [record]}, "index": 0}
        body.update(options)
        return self._json("POST", self._form(form_id) + "/fill", body)

    def download(self, form_id, name):
        """A file the server made, by the name `fill` gave."""
        return self._ask("GET", self._form(form_id) + "/out/" + urllib.parse.quote(name, safe=""))
