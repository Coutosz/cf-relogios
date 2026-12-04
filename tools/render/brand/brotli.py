import subprocess
def decompress(data):
    js = "process.stdout.write(require('zlib').brotliDecompressSync(require('fs').readFileSync(0)))"
    return subprocess.run(["node", "-e", js], input=data, capture_output=True, check=True).stdout
def compress(data, **kw):
    raise NotImplementedError
