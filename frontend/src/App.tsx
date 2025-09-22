import React, { useState, useEffect } from "react";
import axios from "axios";

const API_URL = "http://localhost:5001/api";

interface FileData {
  id: string;
  filename: string;
  description: string;
  size: number;
  mimetype: string;
  uploadedAt: string;
}

interface SearchResult extends FileData {
  snippet: string;
  matchedIn: string[];
}

function App() {
  const [files, setFiles] = useState<FileData[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [uploadForm, setUploadForm] = useState({
    file: null as File | null,
    description: "",
  });
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  useEffect(() => {
    loadFiles();
  }, []);

  const loadFiles = async () => {
    try {
      const response = await axios.get(`${API_URL}/files`);
      setFiles(response.data);
    } catch (error) {
      console.error("Error loading files:", error);
      showMessage("error", "Failed to load files");
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setUploadForm({ ...uploadForm, file: e.target.files[0] });
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!uploadForm.file) {
      showMessage("error", "Please select a file");
      return;
    }

    setIsUploading(true);
    const formData = new FormData();
    formData.append("file", uploadForm.file);
    formData.append("description", uploadForm.description);

    try {
      await axios.post(`${API_URL}/upload`, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      showMessage("success", "File uploaded successfully");
      setUploadForm({ file: null, description: "" });
      const fileInput = document.getElementById(
        "file-input"
      ) as HTMLInputElement;
      if (fileInput) fileInput.value = "";

      await loadFiles();
    } catch (error: any) {
      console.error("Upload error:", error);
      showMessage(
        "error",
        error.response?.data?.error || "Failed to upload file"
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this file?")) {
      return;
    }

    try {
      await axios.delete(`${API_URL}/files/${id}`);
      showMessage("success", "File deleted successfully");
      await loadFiles();
      if (searchResults.length > 0) {
        setSearchResults(searchResults.filter((r) => r.id !== id));
      }
    } catch (error) {
      console.error("Delete error:", error);
      showMessage("error", "Failed to delete file");
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      showMessage("error", "Please enter a search query");
      return;
    }

    setIsSearching(true);
    try {
      const response = await axios.post(`${API_URL}/search`, {
        query: searchQuery,
      });

      setSearchResults(response.data.results);
      if (response.data.results.length === 0) {
        showMessage("info", "No results found");
      }
    } catch (error) {
      console.error("Search error:", error);
      showMessage("error", "Search failed");
    } finally {
      setIsSearching(false);
    }
  };

  const handleDownload = async (id: string) => {
    try {
      const response = await axios.get(`${API_URL}/download/${id}`, {
        responseType: "blob",
      });
      const contentDisposition = response.headers["content-disposition"];
      const filenameMatch =
        contentDisposition && contentDisposition.match(/filename="(.+)"/);
      const filename = filenameMatch ? filenameMatch[1] : "download";

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Download error:", error);
      showMessage("error", "Failed to download file");
    }
  };

  const showMessage = (type: string, text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: "", text: "" }), 5000);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + " KB";
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  const highlightText = (text: string, query: string) => {
    if (!query) return text;

    const parts = text.split(new RegExp(`(${query})`, "gi"));
    return parts.map((part, index) =>
      part.toLowerCase() === query.toLowerCase() ? (
        <mark key={index} className="bg-yellow-300">
          {part}
        </mark>
      ) : (
        part
      )
    );
  };

  return (
    <div className="min-h-screen bg-gray-100">
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <h1 className="text-3xl font-bold text-gray-800 mb-8 text-center">
          File Upload & Content Search System
        </h1>

        {message.text && (
          <div
            className={`mb-4 p-4 rounded-lg ${
              message.type === "error"
                ? "bg-red-100 text-red-700 border border-red-400"
                : message.type === "success"
                ? "bg-green-100 text-green-700 border border-green-400"
                : "bg-blue-100 text-blue-700 border border-blue-400"
            }`}
          >
            {message.text}
          </div>
        )}

        <div className="bg-white rounded-lg shadow-md p-6 mb-8">
          <h2 className="text-xl font-semibold text-gray-700 mb-4">
            Upload File
          </h2>
          <form onSubmit={handleUpload} className="space-y-4">
            <div>
              <label
                htmlFor="file-input"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Select File
              </label>
              <input
                id="file-input"
                type="file"
                onChange={handleFileSelect}
                className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                accept=".txt,.pdf,.docx,.json,.html,.css,.js,.jsx,.ts,.tsx,.md"
              />
              {uploadForm.file && (
                <p className="mt-1 text-sm text-gray-600">
                  Selected: {uploadForm.file.name} (
                  {formatFileSize(uploadForm.file.size)})
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="description"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Description (optional)
              </label>
              <input
                id="description"
                type="text"
                value={uploadForm.description}
                onChange={(e) =>
                  setUploadForm({ ...uploadForm, description: e.target.value })
                }
                className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Enter file description..."
              />
            </div>

            <button
              type="submit"
              disabled={isUploading || !uploadForm.file}
              className="w-full py-2 px-4 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
            >
              {isUploading ? "Uploading..." : "Upload File"}
            </button>
          </form>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6 mb-8">
          <h2 className="text-xl font-semibold text-gray-700 mb-4">
            Search Files
          </h2>
          <form onSubmit={handleSearch} className="flex gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search in file contents, names, or descriptions..."
              className="flex-1 p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <button
              type="submit"
              disabled={isSearching}
              className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-400 transition-colors"
            >
              {isSearching ? "Searching..." : "Search"}
            </button>
            {searchResults.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearchResults([]);
                  setSearchQuery("");
                }}
                className="px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors"
              >
                Clear
              </button>
            )}
          </form>
        </div>

        {searchResults.length > 0 && (
          <div className="bg-white rounded-lg shadow-md p-6 mb-8">
            <h2 className="text-xl font-semibold text-gray-700 mb-4">
              Search Results ({searchResults.length} found)
            </h2>
            <div className="space-y-4">
              {searchResults.map((result) => (
                <div
                  key={result.id}
                  className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50"
                >
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg text-gray-800">
                        {highlightText(result.filename, searchQuery)}
                      </h3>
                      <div className="text-sm text-gray-600 mt-1">
                        Matched in: {result.matchedIn.join(", ")}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleDownload(result.id)}
                        className="text-blue-600 hover:text-blue-800"
                      >
                        Download
                      </button>
                      <button
                        onClick={() => handleDelete(result.id)}
                        className="text-red-600 hover:text-red-800"
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  {result.description && (
                    <p className="text-gray-600 text-sm mb-2">
                      {highlightText(result.description, searchQuery)}
                    </p>
                  )}

                  {result.snippet && (
                    <div className="bg-gray-100 rounded p-2 text-sm text-gray-700 font-mono">
                      {highlightText(result.snippet, searchQuery)}
                    </div>
                  )}

                  <div className="text-xs text-gray-500 mt-2">
                    {formatFileSize(result.size)} •{" "}
                    {formatDate(result.uploadedAt)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-semibold text-gray-700 mb-4">
            Uploaded Files
          </h2>

          {files.length === 0 ? (
            <p className="text-gray-500 text-center py-8">
              No files uploaded yet
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left p-2 font-semibold text-gray-700">
                      Filename
                    </th>
                    <th className="text-left p-2 font-semibold text-gray-700">
                      Description
                    </th>
                    <th className="text-left p-2 font-semibold text-gray-700">
                      Size
                    </th>
                    <th className="text-left p-2 font-semibold text-gray-700">
                      Type
                    </th>
                    <th className="text-left p-2 font-semibold text-gray-700">
                      Uploaded
                    </th>
                    <th className="text-left p-2 font-semibold text-gray-700">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {files.map((file) => (
                    <tr
                      key={file.id}
                      className="border-b border-gray-100 hover:bg-gray-50"
                    >
                      <td className="p-2 text-gray-800">{file.filename}</td>
                      <td className="p-2 text-gray-600">
                        {file.description || (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="p-2 text-gray-600">
                        {formatFileSize(file.size)}
                      </td>
                      <td className="p-2 text-gray-600">
                        <span className="text-xs bg-gray-200 px-2 py-1 rounded">
                          {file.mimetype.split("/")[1] || file.mimetype}
                        </span>
                      </td>
                      <td className="p-2 text-gray-600 text-sm">
                        {formatDate(file.uploadedAt)}
                      </td>
                      <td className="p-2">
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleDownload(file.id)}
                            className="text-blue-600 hover:text-blue-800 text-sm"
                          >
                            Download
                          </button>
                          <button
                            onClick={() => handleDelete(file.id)}
                            className="text-red-600 hover:text-red-800 text-sm"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
