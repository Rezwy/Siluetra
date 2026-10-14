"""Connect a deployed Modal service to .env.local without printing credentials."""

from pathlib import Path

import modal
from modal.workspace import Workspace

ROOT = Path(__file__).resolve().parent.parent
ENV_FILE = ROOT / ".env.local"


def configure():
    deployed = modal.Cls.from_name("siluetra-background-remover", "BackgroundRemover")
    endpoint = deployed().process.get_web_url()
    if not endpoint:
        raise RuntimeError("Deploy BackgroundRemover.process before configuring Next.js.")
    lines = ENV_FILE.read_text(encoding="utf-8").splitlines() if ENV_FILE.exists() else []
    existing = {}
    for line in lines:
        if "=" in line and not line.lstrip().startswith("#"):
            key, value = line.split("=", 1)
            existing[key.strip()] = value.strip()
    token_id = existing.get("MODAL_PROXY_TOKEN_ID", "")
    token_secret = existing.get("MODAL_PROXY_TOKEN_SECRET", "")
    if bool(token_id) != bool(token_secret):
        raise RuntimeError("Existing Proxy Token configuration is incomplete; correct .env.local first.")
    if not token_id:
        token = Workspace.from_context().proxy_tokens.create(name="siluetra-nextjs-local")
        token_id, token_secret = token.token_id, token.token_secret
    updates = {
        "SILUETRA_MODAL_URL": endpoint,
        "MODAL_PROXY_TOKEN_ID": token_id,
        "MODAL_PROXY_TOKEN_SECRET": token_secret,
    }
    output = []
    for line in lines:
        key = line.split("=", 1)[0].strip() if "=" in line and not line.lstrip().startswith("#") else None
        if key in updates:
            output.append(f"{key}={updates.pop(key)}")
        else:
            output.append(line)
    output.extend(f"{key}={value}" for key, value in updates.items())
    ENV_FILE.write_text("\n".join(output) + "\n", encoding="utf-8")
    print("Next.js configuration saved to .env.local. Credentials were not printed.")
    print(f"Endpoint: {endpoint}")


if __name__ == "__main__":
    configure()
