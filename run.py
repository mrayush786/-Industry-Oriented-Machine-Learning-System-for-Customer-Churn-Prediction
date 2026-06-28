"""
run.py — One-click ChurnGuard AI startup script

Steps:
  1. Install Python dependencies
  2. Generate synthetic dataset
  3. Train all ML models
  4. Start Flask server
  5. Open browser dashboard
"""
import os
import sys
import subprocess
import time
import webbrowser
import threading

ROOT    = os.path.dirname(os.path.abspath(__file__))
BACKEND = os.path.join(ROOT, 'backend')
DATA    = os.path.join(BACKEND, 'data', 'churn_data.csv')
MODELS  = os.path.join(BACKEND, 'models')
FRONTEND = os.path.join(ROOT, 'frontend', 'index.html')

def banner():
    print("""
************************************************************
*         ChurnGuard AI — Customer Churn Prediction        *
*         Industry ML System v1.0                          *
************************************************************
""")

def step(n, msg):
    print(f"\n[{n}] {msg}")
    print("*" * 50)


def install_deps():
    req = os.path.join(ROOT, 'requirements.txt')
    print("    Installing Python packages…")
    result = subprocess.run(
        [sys.executable, '-m', 'pip', 'install', '-r', req, '-q'],
        capture_output=True, text=True
    )
    if result.returncode != 0:
        print("    **  Some packages failed to install:")
        print(result.stderr[-500:])
    else:
        print("    * All packages installed")


def generate_data():
    sys.path.insert(0, BACKEND)
    gen = os.path.join(BACKEND, 'data', 'generate_data.py')
    import runpy
    runpy.run_path(gen)


def train_models():
    sys.path.insert(0, BACKEND)
    from ml.pipeline import run_pipeline  # type: ignore[import]
    run_pipeline()


def open_browser():
    # Give Flask a moment to start
    time.sleep(2.5)
    url = 'http://localhost:5000'
    print(f"\n* Opening browser: {url}")
    webbrowser.open(url)


def run_server():
    """Start Flask server — serves frontend via static file serving."""
    sys.path.insert(0, BACKEND)
    from app import app  # type: ignore[import]

    # Serve frontend static files from Flask
    from flask import send_from_directory

    @app.route('/')
    def index():
        return send_from_directory(os.path.join(ROOT, 'frontend'), 'index.html')

    @app.route('/<path:path>')
    def static_files(path):
        return send_from_directory(os.path.join(ROOT, 'frontend'), path)

    print("\n* Flask server starting at http://localhost:5000")
    print("   Press Ctrl+C to stop\n")
    app.run(debug=False, port=5000, host='0.0.0.0', use_reloader=False)


def main():
    banner()

    step(1, "Installing dependencies")
    install_deps()

    step(2, "Generating dataset")
    if os.path.exists(DATA):
        print(f"    **  Dataset already exists — skipping generation")
    else:
        generate_data()

    step(3, "Training ML models")
    results_path = os.path.join(MODELS, 'results.json')
    if os.path.exists(results_path):
        print("    **  Pre-trained models found — skipping training")
        print("    * To retrain, click 'Train Models' in the dashboard")
    else:
        train_models()

    step(4, "Starting web server")
    # Open browser in background thread
    t = threading.Thread(target=open_browser, daemon=True)
    t.start()

    # Start Flask (blocking)
    run_server()


if __name__ == '__main__':
    main()
