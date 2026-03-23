import { Github } from 'lucide-react';
import { getAuthUrl } from '../lib/api';

export default function Login() {
  const handleLogin = async () => {
    try {
      const url = await getAuthUrl();
      const authWindow = window.open(url, 'oauth_popup', 'width=600,height=700');
      
      if (!authWindow) {
        alert('Please allow popups for this site to connect your account.');
      }
    } catch (error) {
      console.error('Failed to get auth URL', error);
      alert('Failed to initiate login. Please check configuration.');
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full bg-zinc-900 border border-zinc-800 rounded-2xl p-8 shadow-2xl text-center">
        <div className="w-16 h-16 bg-zinc-800 rounded-full flex items-center justify-center mx-auto mb-6">
          <Github className="w-8 h-8 text-white" />
        </div>
        <h1 className="text-2xl font-semibold text-white mb-2">Welcome to GitDash</h1>
        <p className="text-zinc-400 mb-8">
          Create and manage your GitHub repositories, upload files, and extract ZIPs directly from your browser.
        </p>
        
        <button
          onClick={handleLogin}
          className="w-full bg-white text-black hover:bg-zinc-200 font-medium py-3 px-4 rounded-xl transition-colors flex items-center justify-center gap-2"
        >
          <Github className="w-5 h-5" />
          Connect with GitHub
        </button>

        <div className="mt-8 text-xs text-zinc-500 text-left bg-zinc-950 p-4 rounded-lg border border-zinc-800">
          <p className="font-semibold mb-1">Setup Instructions:</p>
          <p>1. Create a GitHub OAuth App</p>
          <p>2. Set Authorization callback URL to:</p>
          <code className="block mt-1 p-2 bg-black rounded text-zinc-300 break-all">
            {window.location.origin}/auth/callback
          </code>
        </div>
      </div>
    </div>
  );
}
