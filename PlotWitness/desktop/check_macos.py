"""Offline checks for a locally ad hoc signed thin Electron app.
Also run Apple's codesign verification on macOS before distributing a build.
"""

import hashlib
import plistlib
from struct import unpack_from


def check_macos(contents):
    def require(ok, message):
        if not ok:
            raise ValueError(message)

    inventory = (contents / "_CodeSignature/CodeResources").read_bytes()
    resources = plistlib.loads(inventory)["files2"]
    for name in (
        "app/main.cjs",
        "app/package.json",
        "app/index.html",
        "app/icon.png",
        "PlotWitness.icns",
    ):
        path = "Resources/" + name
        require(
            hashlib.sha256((contents / path).read_bytes()).digest()
            == resources[path]["hash2"],
            path,
        )

    helpers = list((contents / "Frameworks").glob("Electron Helper*.app"))
    require(len(helpers) >= 4, "Missing Electron helpers")
    for helper in helpers:
        require("Frameworks/" + helper.name in resources, helper.name)
        check_code(helper / "Contents", helper.stem, require)
    check_code(contents, "Electron", require)


def check_code(contents, executable, require):
    inventory = (contents / "_CodeSignature/CodeResources").read_bytes()
    # Check the embedded SHA-256 code directory independently of a CMS identity.
    binary = (contents / "MacOS" / executable).read_bytes()
    require(binary[:4] == bytes.fromhex("cffaedfe"), "Expected 64-bit Mach-O")
    pos = 32
    for _ in range(unpack_from("<I", binary, 16)[0]):
        command, length = unpack_from("<II", binary, pos)
        if command == 0x1D:
            offset, size = unpack_from("<II", binary, pos + 8)
            break
        pos += length
    else:
        raise ValueError("Missing embedded signature")
    signature = binary[offset : offset + size]
    magic, _, n = unpack_from(">III", signature)
    require(magic == 0xFADE0CC0, "Unexpected signature")
    entries = dict(unpack_from(">II", signature, 12 + 8 * i) for i in range(n))
    directory = signature[entries[0] :]
    magic, _, _, flags, table, _, special, pages, limit, width, algorithm, _, power = (
        unpack_from(">9I4B", directory)
    )
    require(
        magic == 0xFADE0C02
        and flags & 2
        and width == 32
        and algorithm == 2
        and limit == offset,
        "Expected an ad hoc SHA-256 code directory",
    )
    block = 1 << power
    require(pages == (limit + block - 1) // block and special >= 3, "Bad slot counts")

    def check(index, data):
        at = table + index * width
        require(
            directory[at : at + width] == hashlib.sha256(data).digest(),
            f"Code slot {index}",
        )

    check(-1, (contents / "Info.plist").read_bytes())
    check(-3, inventory)
    for i in range(pages):
        check(i, binary[i * block : min((i + 1) * block, limit)])
