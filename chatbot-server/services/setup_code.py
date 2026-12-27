"""One-time installation secret for an unclaimed OwnChat deployment."""
import os
from pathlib import Path
import re
import secrets
import stat
import tempfile


def generated_code(path: Path) -> str:
    """Publish a complete private file even if two instances start together."""
    try:
        fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    except FileNotFoundError:
        code = secrets.token_hex(24)
        with tempfile.NamedTemporaryFile(dir=path.parent) as pending:
            pending.write(code.encode('ascii'))
            pending.flush()
            os.fsync(pending.fileno())
            try:
                os.link(pending.name, path)
                return code
            except FileExistsError:
                # Another process published its secret first.
                fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)

    with os.fdopen(fd, 'rb') as stored:
        mode = os.fstat(fd).st_mode
        if not stat.S_ISREG(mode) or stat.S_IMODE(mode) != 0o600:
            raise RuntimeError('Expected a private setup-code file with mode 0600')
        raw = stored.read(49)
        if not re.fullmatch(rb'[a-f0-9]{48}', raw):
            raise RuntimeError('Invalid setup-code file')
        return raw.decode('ascii')
