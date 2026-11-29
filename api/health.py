"""Minimal, read-only health endpoint for Vercel Python Functions."""
import json
from http.server import BaseHTTPRequestHandler


class handler(BaseHTTPRequestHandler):
    server_version = "AFYRA"
    sys_version = ""

    def _send_json(self, status, payload, allow=None):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        if allow:
            self.send_header("Allow", allow)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        self._send_json(200, {
            "status": "ok",
            "service": "afyra-web-api",
            "version": "1.0.0",
        })

    def do_HEAD(self):
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()

    def do_POST(self):
        self._send_json(405, {"error": "Method not allowed"}, "GET, HEAD")

    def send_error(self, code, message=None, explain=None):
        # Return generic JSON for unsupported methods and malformed requests.
        self._send_json(code, {"error": "Request not allowed"})

    def log_message(self, format, *args):
        # Avoid logging request data from public health checks.
        return
