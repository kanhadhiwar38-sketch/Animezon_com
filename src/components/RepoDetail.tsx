import { useState, useEffect } from 'react';
import { getRepoTree, getBranches } from '../lib/api';
import { Folder, FileText, ArrowLeft, Upload, ExternalLink, Loader2, GitBranch, ChevronDown } from 'lucide-react';

interface RepoDetailProps {
  repo: any;
  onBack: () => void;
  onUpload: (branch: string) => void;
}

export default function RepoDetail({ repo, onBack, onUpload }: RepoDetailProps) {
  const [tree, setTree] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [selectedBranch, setSelectedBranch] = useState(repo.default_branch);
  const [showBranches, setShowBranches] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentPath, setCurrentPath] = useState('');

  const fetchTree = async () => {
    setLoading(true);
    try {
      const data = await getRepoTree(repo.owner.login, repo.name, selectedBranch);
      setTree(data.tree || []);
      setError('');
    } catch (err: any) {
      setError('Failed to load repository files. It might be empty.');
      setTree([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchBranches = async () => {
    try {
      const data = await getBranches(repo.owner.login, repo.name);
      setBranches(data || []);
    } catch (err) {
      console.error("Failed to fetch branches", err);
    }
  };

  useEffect(() => {
    fetchBranches();
  }, [repo]);

  useEffect(() => {
    fetchTree();
    setCurrentPath('');
  }, [repo, selectedBranch]);

  // Filter tree to show only current directory level
  const currentFiles = tree.filter((item) => {
    if (!currentPath) return !item.path.includes('/');
    return item.path.startsWith(currentPath + '/') && 
           item.path.split('/').length === currentPath.split('/').length + 1;
  }).sort((a, b) => {
    if (a.type === 'tree' && b.type !== 'tree') return -1;
    if (a.type !== 'tree' && b.type === 'tree') return 1;
    return a.path.localeCompare(b.path);
  });

  const handleNavigate = (path: string) => {
    setCurrentPath(path);
  };

  const handleNavigateUp = () => {
    if (!currentPath) return;
    const parts = currentPath.split('/');
    parts.pop();
    setCurrentPath(parts.join('/'));
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-semibold text-white flex items-center gap-2">
              {repo.name}
              <span className="text-xs px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 border border-zinc-700 font-medium">
                {repo.private ? 'Private' : 'Public'}
              </span>
            </h1>
            <p className="text-zinc-400 text-sm mt-1">{repo.description || 'No description provided.'}</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <a
            href={repo.html_url}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white text-sm font-medium rounded-lg transition-colors flex items-center gap-2"
          >
            <ExternalLink className="w-4 h-4" />
            Open in GitHub
          </a>
          <button
            onClick={() => onUpload(selectedBranch)}
            className="px-4 py-2 bg-white text-black hover:bg-zinc-200 text-sm font-medium rounded-lg transition-colors flex items-center gap-2"
          >
            <Upload className="w-4 h-4" />
            Upload Files
          </button>
        </div>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden flex-1 flex flex-col">
        <div className="bg-zinc-950 p-3 border-b border-zinc-800 flex items-center gap-3 text-sm text-zinc-400">
          <div className="relative">
            <button 
              onClick={() => setShowBranches(!showBranches)}
              className="flex items-center gap-2 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 rounded-md border border-zinc-800 transition-colors text-zinc-300"
            >
              <GitBranch className="w-4 h-4" />
              <span className="font-medium">{selectedBranch}</span>
              <ChevronDown className="w-3 h-3 ml-1" />
            </button>
            
            {showBranches && branches.length > 0 && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowBranches(false)} />
                <div className="absolute top-full left-0 mt-1 w-48 bg-zinc-900 border border-zinc-700 rounded-lg shadow-xl z-20 py-1 max-h-64 overflow-y-auto">
                  {branches.map(b => (
                    <button
                      key={b.name}
                      onClick={() => {
                        setSelectedBranch(b.name);
                        setShowBranches(false);
                      }}
                      className={`w-full text-left px-4 py-2 text-sm hover:bg-zinc-800 transition-colors ${b.name === selectedBranch ? 'text-white font-medium bg-zinc-800/50' : 'text-zinc-400'}`}
                    >
                      {b.name}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="flex items-center gap-1 font-mono text-xs ml-2">
            <button 
              onClick={() => setCurrentPath('')}
              className="hover:text-white transition-colors"
            >
              {repo.name}
            </button>
            {currentPath && (
              <>
                <span>/</span>
                <span className="text-white">{currentPath}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {loading ? (
            <div className="flex items-center justify-center h-full text-zinc-500">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center h-full text-zinc-500 p-8 text-center">
              <Folder className="w-12 h-12 mb-3 opacity-20" />
              <p>{error}</p>
              <button
                onClick={() => onUpload(selectedBranch)}
                className="mt-4 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white text-sm font-medium rounded-lg transition-colors"
              >
                Upload Initial Files
              </button>
            </div>
          ) : (
            <ul className="space-y-1">
              {currentPath && (
                <li>
                  <button
                    onClick={handleNavigateUp}
                    className="w-full flex items-center gap-3 px-3 py-2 hover:bg-zinc-800/50 rounded-lg text-sm text-zinc-300 transition-colors text-left"
                  >
                    <Folder className="w-4 h-4 text-zinc-500" />
                    ..
                  </button>
                </li>
              )}
              {currentFiles.map((item) => {
                const isDir = item.type === 'tree';
                const name = item.path.split('/').pop();
                return (
                  <li key={item.sha}>
                    <button
                      onClick={() => isDir ? handleNavigate(item.path) : null}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors text-left ${isDir ? 'hover:bg-zinc-800/50 text-zinc-200 cursor-pointer' : 'text-zinc-400 cursor-default'}`}
                    >
                      {isDir ? (
                        <Folder className="w-4 h-4 text-blue-400" />
                      ) : (
                        <FileText className="w-4 h-4 text-zinc-500" />
                      )}
                      {name}
                    </button>
                  </li>
                );
              })}
              {currentFiles.length === 0 && !currentPath && (
                <div className="p-8 text-center text-zinc-500 text-sm">
                  Repository is empty.
                </div>
              )}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
