import React, { useState, useCallback } from 'react';
import { uploadFiles, uploadZip } from '../lib/api';
import { X, UploadCloud, FileArchive, Loader2, File as FileIcon, Folder as FolderIcon, Trash2 } from 'lucide-react';
import JSZip from 'jszip';

interface UploadModalProps {
  repo: any;
  branch: string;
  onClose: () => void;
  onSuccess: () => void;
}

export default function UploadModal({ repo, branch, onClose, onSuccess }: UploadModalProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [zipEntries, setZipEntries] = useState<{ path: string; size: number }[]>([]);
  const [removedZipEntries, setRemovedZipEntries] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<'files' | 'zip'>('files');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFiles(Array.from(e.target.files));
    }
  };

  const handleZipChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setZipFile(file);
      setRemovedZipEntries(new Set());
      
      try {
        const zip = new JSZip();
        const contents = await zip.loadAsync(file);
        const entries: { path: string; size: number }[] = [];
        
        contents.forEach((relativePath, zipEntry) => {
          if (!zipEntry.dir && !relativePath.includes('__MACOSX') && !relativePath.includes('.DS_Store')) {
            // @ts-ignore
            entries.push({ path: relativePath, size: zipEntry._data?.uncompressedSize || 0 });
          }
        });
        
        setZipEntries(entries);
      } catch (err) {
        console.error("Failed to read ZIP", err);
        setError("Failed to read ZIP file contents for preview.");
      }
    }
  };

  const toggleZipEntryRemoval = (path: string) => {
    setRemovedZipEntries(prev => {
      const newSet = new Set(prev);
      if (newSet.has(path)) {
        newSet.delete(path);
      } else {
        newSet.add(path);
      }
      return newSet;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'files' && files.length === 0) return;
    if (mode === 'zip' && !zipFile) return;
    
    setLoading(true);
    setError('');
    
    try {
      if (mode === 'files') {
        await uploadFiles(repo.owner.login, repo.name, files, message || 'Upload files', branch);
      } else {
        if (removedZipEntries.size > 0) {
          // If files were removed, we need to create a new ZIP on the client
          const zip = new JSZip();
          const originalZip = await new JSZip().loadAsync(zipFile!);
          
          originalZip.forEach((relativePath, zipEntry) => {
            if (!zipEntry.dir && !removedZipEntries.has(relativePath)) {
              zip.file(relativePath, zipEntry.async('blob'));
            }
          });
          
          const newZipBlob = await zip.generateAsync({ type: 'blob' });
          const newZipFile = new File([newZipBlob], zipFile!.name, { type: 'application/zip' });
          await uploadZip(repo.owner.login, repo.name, newZipFile, message || 'Extract and upload ZIP', branch);
        } else {
          // Upload original ZIP
          await uploadZip(repo.owner.login, repo.name, zipFile!, message || 'Extract and upload ZIP', branch);
        }
      }
      onSuccess();
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to upload');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between p-4 border-b border-zinc-800 shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-white">Upload to {repo.name}</h2>
            <p className="text-xs text-zinc-400 mt-0.5">Branch: <span className="font-mono text-zinc-300">{branch}</span></p>
          </div>
          <button onClick={onClose} className="text-zinc-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="flex border-b border-zinc-800 shrink-0">
          <button
            onClick={() => setMode('files')}
            className={`flex-1 py-3 text-sm font-medium transition-colors ${mode === 'files' ? 'text-white border-b-2 border-white' : 'text-zinc-500 hover:text-zinc-300'}`}
          >
            Multiple Files / Folder
          </button>
          <button
            onClick={() => setMode('zip')}
            className={`flex-1 py-3 text-sm font-medium transition-colors ${mode === 'zip' ? 'text-white border-b-2 border-white' : 'text-zinc-500 hover:text-zinc-300'}`}
          >
            Extract ZIP
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg text-sm">
              {error}
            </div>
          )}
          
          {mode === 'files' ? (
            <div className="space-y-4">
              <div className="border-2 border-dashed border-zinc-700 rounded-xl p-8 text-center hover:border-zinc-500 transition-colors relative group">
                <input
                  type="file"
                  multiple
                  // @ts-ignore
                  webkitdirectory=""
                  directory=""
                  onChange={handleFileChange}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <UploadCloud className="w-10 h-10 text-zinc-500 mx-auto mb-3 group-hover:text-zinc-400 transition-colors" />
                <p className="text-sm font-medium text-zinc-300">Click or drag files/folders here</p>
                <p className="text-xs text-zinc-500 mt-1">Supports multiple files and directories</p>
              </div>
              
              {files.length > 0 && (
                <div className="bg-zinc-950 rounded-lg p-3 border border-zinc-800 max-h-40 overflow-y-auto">
                  <p className="text-xs font-medium text-zinc-400 mb-2">{files.length} files selected</p>
                  <ul className="space-y-1">
                    {files.slice(0, 5).map((f, i) => (
                      <li key={i} className="text-xs text-zinc-300 flex items-center gap-2 truncate">
                        <FileIcon className="w-3 h-3 text-zinc-500 shrink-0" />
                        <span className="truncate">{f.webkitRelativePath || f.name}</span>
                      </li>
                    ))}
                    {files.length > 5 && (
                      <li className="text-xs text-zinc-500 italic">...and {files.length - 5} more</li>
                    )}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="border-2 border-dashed border-zinc-700 rounded-xl p-8 text-center hover:border-zinc-500 transition-colors relative group">
                <input
                  type="file"
                  accept=".zip"
                  onChange={handleZipChange}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <FileArchive className="w-10 h-10 text-zinc-500 mx-auto mb-3 group-hover:text-zinc-400 transition-colors" />
                <p className="text-sm font-medium text-zinc-300">Select a ZIP file</p>
                <p className="text-xs text-zinc-500 mt-1">Will be automatically extracted and committed</p>
              </div>
              
              {zipFile && (
                <div className="space-y-3">
                  <div className="bg-zinc-950 rounded-lg p-3 border border-zinc-800 flex items-center gap-3">
                    <FileArchive className="w-5 h-5 text-emerald-500" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-white truncate">{zipFile.name}</p>
                      <p className="text-xs text-zinc-500">{(zipFile.size / 1024 / 1024).toFixed(2)} MB</p>
                    </div>
                  </div>
                  
                  {zipEntries.length > 0 && (
                    <div className="bg-zinc-950 rounded-lg p-3 border border-zinc-800 max-h-48 overflow-y-auto">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-xs font-medium text-zinc-400">Preview ({zipEntries.length} files)</p>
                        <p className="text-xs text-zinc-500">Click trash to exclude</p>
                      </div>
                      <ul className="space-y-1">
                        {zipEntries.map((entry, i) => {
                          const isRemoved = removedZipEntries.has(entry.path);
                          return (
                            <li key={i} className={`text-xs flex items-center justify-between p-1.5 rounded-md transition-colors ${isRemoved ? 'bg-red-500/10 text-zinc-500' : 'hover:bg-zinc-900 text-zinc-300'}`}>
                              <div className="flex items-center gap-2 min-w-0 flex-1">
                                <FileIcon className={`w-3 h-3 shrink-0 ${isRemoved ? 'text-zinc-600' : 'text-zinc-500'}`} />
                                <span className={`truncate ${isRemoved ? 'line-through' : ''}`}>{entry.path}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => toggleZipEntryRemoval(entry.path)}
                                className={`p-1 rounded-md transition-colors shrink-0 ml-2 ${isRemoved ? 'text-zinc-400 hover:text-white hover:bg-zinc-800' : 'text-zinc-500 hover:text-red-400 hover:bg-red-500/10'}`}
                                title={isRemoved ? "Include file" : "Exclude file"}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
          
          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-1">Commit Message</label>
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-zinc-600"
              placeholder={mode === 'files' ? "Add files via GitDash" : "Extract ZIP via GitDash"}
            />
          </div>
          
          <div className="pt-4 flex justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-zinc-300 hover:text-white transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || (mode === 'files' ? files.length === 0 : !zipFile)}
              className="px-4 py-2 bg-white text-black hover:bg-zinc-200 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium rounded-lg transition-colors flex items-center gap-2"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading ? 'Uploading...' : 'Commit & Push'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
