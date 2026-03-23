import express from "express";
import { createServer as createViteServer } from "vite";
import multer from "multer";
import AdmZip from "adm-zip";
import axios from "axios";
import cookieSession from "cookie-session";
import fs from "fs";
import path from "path";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  app.use(
    cookieSession({
      name: "github-session",
      keys: [process.env.SESSION_SECRET || "default_secret_key_change_me"],
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
      secure: true,
      sameSite: "none",
      httpOnly: true,
    })
  );

  const upload = multer({ dest: "uploads/" });

  // Helper to get GitHub API headers
  const getGitHubHeaders = (token: string) => ({
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github.v3+json",
  });

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // 1. Auth URL
  app.get("/api/auth/url", (req, res) => {
    const redirectUri = `${process.env.APP_URL}/auth/callback`;
    const params = new URLSearchParams({
      client_id: process.env.GITHUB_CLIENT_ID || "",
      redirect_uri: redirectUri,
      scope: "repo user",
    });
    res.json({ url: `https://github.com/login/oauth/authorize?${params}` });
  });

  // 2. Auth Callback
  app.get(["/auth/callback", "/auth/callback/"], async (req, res) => {
    const { code } = req.query;
    if (!code) {
      return res.status(400).send("No code provided");
    }

    try {
      const tokenResponse = await axios.post(
        "https://github.com/login/oauth/access_token",
        {
          client_id: process.env.GITHUB_CLIENT_ID,
          client_secret: process.env.GITHUB_CLIENT_SECRET,
          code,
          redirect_uri: `${process.env.APP_URL}/auth/callback`,
        },
        { headers: { Accept: "application/json" } }
      );

      const accessToken = tokenResponse.data.access_token;
      if (!accessToken) {
        throw new Error("Failed to get access token");
      }

      // @ts-ignore
      req.session.accessToken = accessToken;

      res.send(`
        <html>
          <body>
            <script>
              if (window.opener) {
                window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS' }, '*');
                window.close();
              } else {
                window.location.href = '/';
              }
            </script>
            <p>Authentication successful. This window should close automatically.</p>
          </body>
        </html>
      `);
    } catch (error) {
      console.error("OAuth error:", error);
      res.status(500).send("Authentication failed");
    }
  });

  // Middleware to check auth
  const requireAuth = (req: any, res: any, next: any) => {
    if (!req.session?.accessToken) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    next();
  };

  // 3. Get User
  app.get("/api/user", requireAuth, async (req: any, res) => {
    try {
      const response = await axios.get("https://api.github.com/user", {
        headers: getGitHubHeaders(req.session.accessToken),
      });
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response?.status || 500).json({ error: "Failed to fetch user" });
    }
  });

  // 4. List Repositories
  app.get("/api/repos", requireAuth, async (req: any, res) => {
    try {
      const response = await axios.get("https://api.github.com/user/repos?sort=updated&per_page=100", {
        headers: getGitHubHeaders(req.session.accessToken),
      });
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response?.status || 500).json({ error: "Failed to fetch repositories" });
    }
  });

  // 5. Create Repository
  app.post("/api/repos", requireAuth, async (req: any, res) => {
    const { name, description, private: isPrivate, auto_init } = req.body;
    try {
      const response = await axios.post(
        "https://api.github.com/user/repos",
        { name, description, private: isPrivate, auto_init },
        { headers: getGitHubHeaders(req.session.accessToken) }
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response?.status || 500).json({ error: error.response?.data?.message || "Failed to create repository" });
    }
  });

  // Helper to commit multiple files using GitHub Trees API
  async function commitFiles(token: string, owner: string, repo: string, files: { path: string; content: string; encoding: 'utf-8' | 'base64' }[], message: string, branch: string = "main") {
    const headers = getGitHubHeaders(token);
    const baseUrl = `https://api.github.com/repos/${owner}/${repo}`;

    // 1. Get current commit object
    let currentCommitSha;
    let baseTreeSha;
    try {
      const refResponse = await axios.get(`${baseUrl}/git/refs/heads/${branch}`, { headers });
      currentCommitSha = refResponse.data.object.sha;
      const commitResponse = await axios.get(`${baseUrl}/git/commits/${currentCommitSha}`, { headers });
      baseTreeSha = commitResponse.data.tree.sha;
    } catch (e) {
      // Branch might not exist, fallback to master or create
      try {
        const refResponse = await axios.get(`${baseUrl}/git/refs/heads/master`, { headers });
        currentCommitSha = refResponse.data.object.sha;
        const commitResponse = await axios.get(`${baseUrl}/git/commits/${currentCommitSha}`, { headers });
        baseTreeSha = commitResponse.data.tree.sha;
        branch = "master";
      } catch (e2) {
         throw new Error("Could not find base branch (main or master). Repository might be empty.");
      }
    }

    // 2. Create Blobs for files
    const treeItems = await Promise.all(
      files.map(async (file) => {
        const blobResponse = await axios.post(
          `${baseUrl}/git/blobs`,
          { content: file.content, encoding: file.encoding },
          { headers }
        );
        return {
          path: file.path,
          mode: "100644",
          type: "blob",
          sha: blobResponse.data.sha,
        };
      })
    );

    // 3. Create Tree
    const treeResponse = await axios.post(
      `${baseUrl}/git/trees`,
      { base_tree: baseTreeSha, tree: treeItems },
      { headers }
    );
    const newTreeSha = treeResponse.data.sha;

    // 4. Create Commit
    const newCommitResponse = await axios.post(
      `${baseUrl}/git/commits`,
      { message, tree: newTreeSha, parents: [currentCommitSha] },
      { headers }
    );
    const newCommitSha = newCommitResponse.data.sha;

    // 5. Update Ref
    await axios.patch(
      `${baseUrl}/git/refs/heads/${branch}`,
      { sha: newCommitSha },
      { headers }
    );

    return newCommitSha;
  }

  // 6. Upload Files (Multiple)
  app.post("/api/repos/:owner/:repo/upload", requireAuth, upload.array("files"), async (req: any, res) => {
    const { owner, repo } = req.params;
    const { message, branch } = req.body;
    const files = req.files as Express.Multer.File[];

    if (!files || files.length === 0) {
      return res.status(400).json({ error: "No files uploaded" });
    }

    try {
      const filesToCommit = files.map((file) => {
        const content = fs.readFileSync(file.path, { encoding: "base64" });
        // Use originalname as path (might need adjustment if folders are supported via webkitRelativePath)
        // For simplicity, we assume flat or client sends path in originalname
        return {
          path: file.originalname,
          content,
          encoding: "base64" as const,
        };
      });

      await commitFiles(req.session.accessToken, owner, repo, filesToCommit, message || "Upload files", branch || "main");

      // Cleanup
      files.forEach((file) => fs.unlinkSync(file.path));

      res.json({ success: true, message: "Files committed successfully" });
    } catch (error: any) {
      console.error("Upload error:", error.response?.data || error.message);
      res.status(500).json({ error: error.response?.data?.message || error.message || "Failed to upload files" });
    }
  });

  // 7. Upload and Extract ZIP
  app.post("/api/repos/:owner/:repo/upload-zip", requireAuth, upload.single("file"), async (req: any, res) => {
    const { owner, repo } = req.params;
    const { message, branch } = req.body;
    const file = req.file;

    if (!file) {
      return res.status(400).json({ error: "No ZIP file uploaded" });
    }

    try {
      const zip = new AdmZip(file.path);
      const zipEntries = zip.getEntries();
      
      const filesToCommit: { path: string; content: string; encoding: 'base64' }[] = [];

      zipEntries.forEach((zipEntry) => {
        if (!zipEntry.isDirectory) {
          // Ignore __MACOSX and .DS_Store
          if (zipEntry.entryName.includes("__MACOSX") || zipEntry.entryName.includes(".DS_Store")) {
            return;
          }
          
          const content = zipEntry.getData().toString("base64");
          filesToCommit.push({
            path: zipEntry.entryName,
            content,
            encoding: "base64",
          });
        }
      });

      if (filesToCommit.length === 0) {
        throw new Error("ZIP file is empty or contains only directories");
      }

      await commitFiles(req.session.accessToken, owner, repo, filesToCommit, message || "Upload from ZIP", branch || "main");

      // Cleanup
      fs.unlinkSync(file.path);

      res.json({ success: true, message: "ZIP extracted and committed successfully", fileCount: filesToCommit.length });
    } catch (error: any) {
      console.error("ZIP Upload error:", error.response?.data || error.message);
      res.status(500).json({ error: error.response?.data?.message || error.message || "Failed to process ZIP file" });
    }
  });

  // 8. Get Repo Branches
  app.get("/api/repos/:owner/:repo/branches", requireAuth, async (req: any, res) => {
    const { owner, repo } = req.params;
    try {
      const response = await axios.get(`https://api.github.com/repos/${owner}/${repo}/branches`, {
        headers: getGitHubHeaders(req.session.accessToken),
      });
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response?.status || 500).json({ error: error.message });
    }
  });

  // 9. Get Repo Tree (for file explorer)
  app.get("/api/repos/:owner/:repo/tree", requireAuth, async (req: any, res) => {
    const { owner, repo } = req.params;
    const { branch = "main" } = req.query;
    try {
      const response = await axios.get(`https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`, {
        headers: getGitHubHeaders(req.session.accessToken),
      });
      res.json(response.data);
    } catch (error: any) {
      // Fallback to master if main fails
      if (branch === "main") {
        try {
          const response = await axios.get(`https://api.github.com/repos/${owner}/${repo}/git/trees/master?recursive=1`, {
            headers: getGitHubHeaders(req.session.accessToken),
          });
          return res.json(response.data);
        } catch (e) {}
      }
      res.status(error.response?.status || 500).json({ error: "Failed to fetch repository tree" });
    }
  });

  // Logout
  app.post("/api/auth/logout", (req: any, res) => {
    req.session = null;
    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static("dist"));
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
