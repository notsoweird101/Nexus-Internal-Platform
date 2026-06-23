"use client";

import React, { useState } from "react";
import {
  FaDownload,
  FaFilePdf,
  FaFileWord,
  FaFileExcel,
  FaFileArchive,
  FaFileImage,
  FaFileVideo,
} from "react-icons/fa";
import { FiX } from "react-icons/fi";

export default function AttachmentSection({
  attachmentData,
}: {
  attachmentData: any;
}) {
  const [previewFile, setPreviewFile] = useState<null | {
    url: string;
    name: string;
    type: string;
  }>(null);

  const [hovered, setHovered] = useState(false);

  const closeModal = () => setPreviewFile(null);

  const getFileExtension = (filename: string): string =>
    filename?.split(".").pop()?.toLowerCase() || "";

  const ext = getFileExtension(attachmentData?.name);

  const fileIcons: Record<string, JSX.Element> = {
    pdf: <FaFilePdf size={16} className="text-red-500" />,
    docx: <FaFileWord size={16} className="text-blue-500" />,
    xlsx: <FaFileExcel size={16} className="text-green-500" />,
    zip: <FaFileArchive size={16} className="text-yellow-500" />,
    jpg: <FaFileImage size={16} className="text-pink-500" />,
    jpeg: <FaFileImage size={16} className="text-pink-500" />,
    png: <FaFileImage size={16} className="text-pink-500" />,
    mp4: <FaFileVideo size={16} className="text-purple-400" />,
    webm: <FaFileVideo size={16} className="text-purple-400" />,
    ogg: <FaFileVideo size={16} className="text-purple-400" />,
    mov: <FaFileVideo size={16} className="text-purple-400" />,
  };

  const handleImageDownload = async (url: string, filename: string) => {
    try {
      const response = await fetch(url); // removed `{ mode: "cors" }`
      if (!response.ok) throw new Error("Network response was not ok");

      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(blobUrl);
    } catch (error) {
      console.error("Image download failed:", error);
      alert("Failed to download image. The file host may not allow it.");
    }
  };



  return (
    <div>
      <div className="mt-2 flex flex-col gap-4">
        {attachmentData && attachmentData.url && (
          <>
            {/* Image Preview */}
            {["jpg", "jpeg", "png"].includes(ext) && (
              <div
                className="flex flex-col items-center relative cursor-pointer"
                onMouseEnter={() => setHovered(true)}
                onMouseLeave={() => setHovered(false)}
                onClick={() =>
                  setPreviewFile({
                    url: attachmentData.url,
                    name: attachmentData.name,
                    type: "image",
                  })
                }
              >
                <img
                  src={attachmentData.url}
                  alt={attachmentData.name}
                  className="h-auto w-auto max-w-[200px] max-h-[200px] object-contain rounded-lg"
                />
                {hovered && (
                  <>
                    <a
                      href={attachmentData.url}
                      download={attachmentData.name}
                      className="absolute top-2 right-2 text-white hover:text-blue-400 p-1 rounded-full bg-zinc-800/70"
                      title="Download"
                    >
                      {/* <FaDownload size={12} /> */}
                    </a>
                    <div className="absolute top-2 left-2 text-white">
                      {fileIcons[ext]}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Video Preview */}
            {["mp4", "webm", "ogg", "mov"].includes(ext) && (
              <div
                className="relative cursor-pointer transition-shadow duration-300 ease-in-out"
                style={{
                  width: "250px",
                  height: "140px",
                  boxShadow: "0 0 24px rgba(0, 0, 0, 0.8), 0 8px 16px rgba(0, 0, 0, 0.6)",
                }}
                onMouseEnter={() => setHovered(true)}
                onMouseLeave={() => setHovered(false)}
                onClick={() =>
                  setPreviewFile({
                    url: attachmentData.url,
                    name: attachmentData.name,
                    type: "video",
                  })
                }
              >
                <video
                  src={attachmentData.url}
                  controls
                  className="w-full h-full rounded-lg object-cover"
                />
                {hovered && (
                  <>
                    <a
                      href={attachmentData.url}
                      download={attachmentData.name}
                      className="absolute top-2 right-2 text-white hover:text-blue-400 p-1 rounded-full bg-zinc-800/70"
                      title="Download"
                    >
                      <FaDownload size={12} />
                    </a>
                    <div className="absolute top-2 left-2 text-white">
                      {fileIcons[ext]}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Document & Spreadsheet & Word Preview (clickable with iframe) */}
            {["pdf", "docx", "xlsx"].includes(ext) && (
              <div
                className="relative cursor-pointer flex items-center justify-center"
                onMouseEnter={() => setHovered(true)}
                onMouseLeave={() => setHovered(false)}
                onClick={() =>
                  setPreviewFile({
                    url: attachmentData.url,
                    name: attachmentData.name,
                    type: ext,
                  })
                }
                style={{
                  maxWidth: "200px",
                  maxHeight: "250px",
                  borderRadius: "0.5rem",
                  overflow: "hidden",
                  boxShadow: "0 0 24px rgba(0, 0, 0, 0.8), 0 8px 16px rgba(0, 0, 0, 0.6)",
                }}
              >
                <iframe
                  src={
                    ext === "pdf"
                      ? attachmentData.url
                      : `https://docs.google.com/gview?url=${encodeURIComponent(
                        attachmentData.url
                      )}&embedded=true`
                  }
                  className="pointer-events-none"
                  style={{
                    width: "auto",
                    height: "auto",
                    maxWidth: "200px",
                    maxHeight: "250px",
                    border: "none",
                  }}
                />
                {hovered && (
                  <>
                    <a
                      href={attachmentData.url}
                      download={attachmentData.name}
                      className="absolute top-2 right-2 text-white hover:text-blue-400 p-1 rounded-full bg-zinc-800/70"
                      title="Download"
                    >
                      <FaDownload size={12} />
                    </a>
                    <div className="absolute top-2 left-2 text-white">
                      {fileIcons[ext]}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Fallback for zip */}
            {ext === "zip" && (
              <div
                className="relative flex flex-col items-center transition-shadow duration-300 ease-in-out"
                onMouseEnter={() => setHovered(true)}
                onMouseLeave={() => setHovered(false)}
                onClick={() =>
                  setPreviewFile({
                    url: attachmentData.url,
                    name: attachmentData.name,
                    type: "zip",
                  })
                }
                style={{
                  width: "128px",
                  height: "160px",
                  backgroundColor: "#3f3f46",
                  boxShadow: "0 0 24px rgba(0, 0, 0, 0.8), 0 8px 16px rgba(0, 0, 0, 0.6)",
                  borderRadius: "0.5rem",
                }}
              >
                <div className="w-full h-full flex items-center justify-center text-white text-xs text-center p-4">
                  {attachmentData.name}
                </div>
                {hovered && (
                  <>
                    <a
                      href={attachmentData.url}
                      download={attachmentData.name}
                      className="absolute top-2 right-2 text-blue-500 hover:text-blue-400"
                      title="Download"
                    >
                      <FaDownload size={16} />
                    </a>
                    <div className="absolute top-2 left-2 text-white">
                      {fileIcons[ext]}
                    </div>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal Preview */}
      {previewFile && (
        <div
          className="fixed inset-0 bg-black bg-opacity-60 backdrop-blur-sm flex items-center justify-center z-50"
          onClick={closeModal}
        >
          <div
            className="p-4 rounded-md relative max-w-[90vw] max-h-[90vh] overflow-auto flex items-center shadow-2xl"
            style={{
              background: "transparent",
              boxShadow: "0 0 40px rgba(0, 0, 0, 0.8)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="absolute top-2 right-2 flex items-center gap-2 pr-5">
              {previewFile.type === "image" ? (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleImageDownload(previewFile.url, previewFile.name);
                  }}
                  className="text-white hover:text-blue-400 text-sm translate-y-[-4px]"
                  title="Download"
                >
                  {/* <FaDownload size={14} /> */}
                </button>
              ) : (
                ["video", "docx", "xlsx", "zip"].includes(previewFile.type) && (
                  <a
                    href={previewFile.url}
                    download={previewFile.name}
                    className="text-white hover:text-blue-400 text-sm translate-y-[-4px]"
                    title="Download"
                  >
                    <FaDownload size={14} />
                  </a>
                )
              )}

              <button
                className="text-gray-300 hover:text-red-400 text-2xl translate-y-[-4px]"
                onClick={closeModal}
                title="Close"
              >
                <FiX size={26} />
              </button>
            </div>


            {previewFile.type === "image" && (
              <div className="relative p-3">
                <img
                  src={previewFile.url}
                  alt="preview"
                  className="max-w-full max-h-[70vh] rounded"
                />
              </div>
            )}
            {previewFile.type === "video" && (
              <div className="relative p-3">
                <video
                  src={previewFile.url}
                  controls
                  className="max-w-full max-h-[80vh] rounded"
                />
              </div>
            )}
            {["pdf", "docx", "xlsx"].includes(previewFile.type) && (
              <div className="relative p-3 w-[80vw] h-[80vh] max-w-[600px] max-h-[700px] flex items-center">
                <iframe
                  src={
                    previewFile.type === "pdf"
                      ? previewFile.url
                      : `https://docs.google.com/gview?url=${encodeURIComponent(
                        previewFile.url
                      )}&embedded=true`
                  }
                  className="w-full h-full rounded"
                  style={{ border: "none" }}
                />
              </div>
            )}
            {previewFile.type === "zip" && (
              <div className="text-white text-center p-3 bg-zinc-800 flex items-center">
                <p className="mb-2">Preview not available for ZIP files.</p>
                <a
                  href={previewFile.url}
                  download={previewFile.name}
                  className="text-blue-400 underline "
                >
                  Download {previewFile.name}
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
