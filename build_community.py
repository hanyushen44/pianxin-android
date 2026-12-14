#!/usr/bin/env python3
"""Build a private debug APK from this source tree with official Android SDK tools."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "app" / "src" / "main"

def run(*command):
    subprocess.run([os.fspath(part) for part in command], check=True)

def build(sdk, output, mode):
    sdk = sdk.expanduser().resolve(strict=True)
    android = sdk / "platforms" / "android-35" / "android.jar"
    tools = sdk / "build-tools" / "35.0.0"
    exe = ".exe" if os.name == "nt" else ""
    aapt = tools / ("aapt2" + exe)
    zipalign = tools / ("zipalign" + exe)
    d8 = tools / "lib" / "d8.jar"
    apksigner = tools / "lib" / "apksigner.jar"
    for path in (android, aapt, zipalign, d8, apksigner):
        if not path.is_file():
            raise SystemExit(f"Missing Android SDK component: {path}")
    for tool in ("java", "javac", "jar", "keytool"):
        if not shutil.which(tool):
            raise SystemExit(f"Missing JDK command: {tool}")
    output = output.expanduser().resolve()
    if output.exists():
        raise SystemExit(f"Refusing to overwrite {output}")
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="pianxin-android-") as scratch:
        temp = Path(scratch)
        sdk_platform = temp / "android.jar"
        shutil.copyfile(android, sdk_platform)
        android = sdk_platform
        src = temp / "src"
        shutil.copytree(SOURCE, src)
        classes, dex = temp / "classes", temp / "dex"
        classes.mkdir()
        dex.mkdir()
        resource_zip = temp / "resources.zip"
        apk = temp / "base.apk"
        aligned = temp / "aligned.apk"
        signed = temp / "signed.apk"
        class_jar = temp / "classes.jar"
        run(aapt, "compile", "--dir", src / "res", "-o", resource_zip)
        run(aapt, "link", "-o", apk, "-I", android, "--manifest", src / "AndroidManifest.xml", "-A", src / "assets", resource_zip)
        run("javac", "--release", "8", "-encoding", "UTF-8", "-classpath", android, "-d", classes, *sorted((src / "java").rglob("*.java")))
        run("jar", "cf", class_jar, "-C", classes, ".")
        run("java", "-cp", d8, "com.android.tools.r8.D8", "--min-api", "26", "--lib", android, "--output", dex, class_jar)
        run("jar", "uf", apk, "-C", dex, "classes.dex")
        run(zipalign, "-f", "4", apk, aligned)
        run(zipalign, "-c", "4", aligned)
        if mode:
            with output.open("xb") as stream, aligned.open("rb") as content:
                shutil.copyfileobj(content, stream)
        else:
            # This local dev key is generated fresh and is never shipped in the source zip.
            key = output.parent / "pianxin-dev.jks"
            if not key.exists():
                run("keytool", "-genkeypair", "-noprompt", "-keystore", key, "-storetype", "JKS",
                    "-storepass", "android", "-keypass", "android", "-alias", "localdev",
                    "-dname", "CN=Pianxin Local Debug", "-keyalg", "RSA", "-keysize", "2048", "-validity", "3650")
            run("java", "-jar", apksigner, "sign", "--ks", key, "--ks-key-alias", "localdev",
                "--ks-pass", "pass:android", "--key-pass", "pass:android", "--out", signed, aligned)
            run("java", "-jar", apksigner, "verify", "--verbose", signed)
            with output.open("xb") as stream, signed.open("rb") as content:
                shutil.copyfileobj(content, stream)
    print(f"Built {output}")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sdk", type=Path, default=os.getenv("ANDROID_SDK_ROOT") or os.getenv("ANDROID_HOME"),
                        help="Android SDK root (platform android-35 and Build Tools 35.0.0)")
    parser.add_argument("--out", type=Path, default=ROOT / "build" / "Pianxin-community-debug.apk")
    parser.add_argument("--unsigned", action="store_true", help="Build an unsigned APK without generating a key.")
    parsed = parser.parse_args()
    if parsed.sdk is None:
        parser.error("pass --sdk or set ANDROID_SDK_ROOT")
    build(Path(parsed.sdk), parsed.out, parsed.unsigned)
