import axios from 'axios';

export const api = axios.create({
  baseURL: '/api',
});

export const getAuthUrl = async () => {
  const { data } = await api.get('/auth/url');
  return data.url;
};

export const getUser = async () => {
  const { data } = await api.get('/user');
  return data;
};

export const getRepos = async () => {
  const { data } = await api.get('/repos');
  return data;
};

export const createRepo = async (repoData: { name: string; description: string; private: boolean; auto_init: boolean }) => {
  const { data } = await api.post('/repos', repoData);
  return data;
};

export const uploadFiles = async (owner: string, repo: string, files: File[], message: string, branch: string) => {
  const formData = new FormData();
  files.forEach((file) => {
    // We send the path as originalname to preserve folders if possible
    formData.append('files', file, file.webkitRelativePath || file.name);
  });
  formData.append('message', message);
  formData.append('branch', branch);

  const { data } = await api.post(`/repos/${owner}/${repo}/upload`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
};

export const uploadZip = async (owner: string, repo: string, file: File, message: string, branch: string) => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('message', message);
  formData.append('branch', branch);

  const { data } = await api.post(`/repos/${owner}/${repo}/upload-zip`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
};

export const getRepoTree = async (owner: string, repo: string, branch?: string) => {
  const { data } = await api.get(`/repos/${owner}/${repo}/tree${branch ? `?branch=${branch}` : ''}`);
  return data;
};

export const getBranches = async (owner: string, repo: string) => {
  const { data } = await api.get(`/repos/${owner}/${repo}/branches`);
  return data;
};

export const logout = async () => {
  await api.post('/auth/logout');
};
