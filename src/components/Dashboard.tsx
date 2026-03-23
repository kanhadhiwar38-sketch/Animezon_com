import { useState, useEffect } from 'react';
import { getRepos, getUser, logout } from '../lib/api';
import CreateRepoModal from './CreateRepoModal';
import RepoDetail from './RepoDetail';
import UploadModal from './UploadModal';
import { Search, Plus, Book, LogOut, Loader2, Github } from 'lucide-react';

export default function Dashboard() {
  const [user, setUser] = useState<any>(null);
  const [repos, setRepos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  
  const [selectedRepo, setSelectedRepo] = useState<any>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadBranch, setUploadBranch] = useState('');

  const fetchData = async () => {
    try {
      const [userData, reposData] = await Promise.all([getUser(), getRepos()]);
      setUser(userData);
      setRepos(reposData);
    } catch (error) {
      console.error('Failed to fetch data', error);
      // If unauthorized, reload to show login
      if ((error as any).response?.status === 401) {
        window.location.reload();
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleLogout = async () => {
    await logout();
    window.location.reload();
  };

  const filteredRepos = repos.filter(r => r.name.toLowerCase().includes(search.toLowerCase()));

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-white animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-300 flex flex-col font-sans">
      {/* Header */}
      <header className="border-b border-zinc-800 bg-zinc-900/50 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center">
              <Github className="w-5 h-5 text-black" />
            </div>
            <span className="font-semibold text-white text-lg tracking-tight">GitDash</span>
          </div>
          
          <div className="flex items-center gap-4">
            {user && (
              <div className="flex items-center gap-3">
                <img src={user.avatar_url} alt={user.login} className="w-8 h-8 rounded-full border border-zinc-700" />
                <span className="text-sm font-medium text-zinc-200 hidden sm:block">{user.login}</span>
              </div>
            )}
            <button
              onClick={handleLogout}
              className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
        {selectedRepo ? (
          <RepoDetail
            repo={selectedRepo}
            onBack={() => setSelectedRepo(null)}
            onUpload={(branch) => {
              setUploadBranch(branch);
              setShowUploadModal(true);
            }}
          />
        ) : (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h1 className="text-2xl font-semibold text-white">Repositories</h1>
              <button
                onClick={() => setShowCreateModal(true)}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium rounded-lg transition-colors flex items-center gap-2 w-full sm:w-auto justify-center"
              >
                <Plus className="w-4 h-4" />
                New Repository
              </button>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
              <input
                type="text"
                placeholder="Find a repository..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-10 pr-4 py-3 text-white focus:outline-none focus:border-zinc-600 transition-colors"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredRepos.map((repo) => (
                <div
                  key={repo.id}
                  onClick={() => setSelectedRepo(repo)}
                  className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 hover:border-zinc-600 cursor-pointer transition-all hover:shadow-lg hover:shadow-black/20 group"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2 text-blue-400 group-hover:text-blue-300 transition-colors font-semibold truncate">
                      <Book className="w-4 h-4 shrink-0" />
                      <span className="truncate">{repo.name}</span>
                    </div>
                    <span className="text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 border border-zinc-700 shrink-0">
                      {repo.private ? 'Private' : 'Public'}
                    </span>
                  </div>
                  <p className="text-sm text-zinc-500 line-clamp-2 min-h-[2.5rem]">
                    {repo.description || 'No description'}
                  </p>
                  <div className="mt-4 pt-4 border-t border-zinc-800/50 flex items-center justify-between text-xs text-zinc-500">
                    <span>{repo.language || 'Unknown'}</span>
                    <span>Updated {new Date(repo.updated_at).toLocaleDateString()}</span>
                  </div>
                </div>
              ))}
              {filteredRepos.length === 0 && (
                <div className="col-span-full py-12 text-center text-zinc-500 border-2 border-dashed border-zinc-800 rounded-xl">
                  No repositories found matching "{search}"
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Modals */}
      {showCreateModal && (
        <CreateRepoModal
          onClose={() => setShowCreateModal(false)}
          onSuccess={(repo) => {
            setShowCreateModal(false);
            setRepos([repo, ...repos]);
            setSelectedRepo(repo);
          }}
        />
      )}

      {showUploadModal && selectedRepo && (
        <UploadModal
          repo={selectedRepo}
          branch={uploadBranch}
          onClose={() => setShowUploadModal(false)}
          onSuccess={() => {
            setShowUploadModal(false);
            // Trigger a refresh of the repo detail view by unmounting and remounting or just passing a refresh prop
            // For simplicity, we'll just clear and re-select
            const r = selectedRepo;
            setSelectedRepo(null);
            setTimeout(() => setSelectedRepo(r), 10);
          }}
        />
      )}
    </div>
  );
}
