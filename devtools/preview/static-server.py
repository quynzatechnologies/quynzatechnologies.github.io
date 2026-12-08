"""Servidor para la revisión explícitamente estática de páginas públicas."""

from http.server import HTTPServer, SimpleHTTPRequestHandler
import sys


def main():
    port = int(sys.argv[1])
    try:
        server = HTTPServer(('127.0.0.1', port), SimpleHTTPRequestHandler)
    except OSError as error:
        print(f'ERROR: no se pudo abrir el puerto {port}: {error}. '
              'Si está ocupado, elige otro con --port.', file=sys.stderr)
        return 1
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print('\nServidor detenido.')
    finally:
        server.server_close()
    return 0


if __name__ == '__main__':
    sys.exit(main())
