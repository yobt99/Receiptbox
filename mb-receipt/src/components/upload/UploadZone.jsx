import React, { useRef, useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Upload, Camera, Image as ImageIcon } from "lucide-react";

export default function UploadZone({ onFileSelect, onCameraCapture, dragActive, onDragHandlers }) {
  const [showCamera, setShowCamera] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);
  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: isMobile ? 'environment' : 'user' },
        audio: false 
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setIsCameraReady(true);
    } catch (err) {
      console.error("Camera access error:", err);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setIsCameraReady(false);
  };

  const capturePhoto = () => {
    if (!videoRef.current || !isCameraReady) return;

    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(videoRef.current, 0, 0);

    canvas.toBlob((blob) => {
      const file = new File([blob], `receipt-${Date.now()}.jpg`, { type: 'image/jpeg' });
      onCameraCapture(file);
      setShowCamera(false);
    }, 'image/jpeg', 0.95);
  };

  useEffect(() => {
    if (showCamera) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [showCamera]);

  return (
    <>
      <div 
        className={`
          border-2 border-dashed rounded-2xl p-12 transition-all duration-300
          ${dragActive 
            ? 'border-slate-400 bg-slate-50' 
            : 'border-slate-300 hover:border-slate-400 bg-white/50'
          }
        `}
        {...onDragHandlers}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,.pdf"
          onChange={onFileSelect}
          className="hidden"
        />
        
        <div className="text-center max-w-md mx-auto">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-slate-100 to-slate-200 mb-6">
            <Upload className="w-10 h-10 text-slate-700" />
          </div>
          
          <h3 className="text-2xl font-bold text-slate-900 mb-3">
            Upload Your Receipts
          </h3>
          <p className="text-slate-600 mb-8">
            Drag and drop receipt images or PDFs here, or choose a method below
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button
              onClick={() => fileInputRef.current?.click()}
              size="lg"
              className="bg-slate-900 hover:bg-slate-800 text-white shadow-lg shadow-slate-900/20"
            >
              <ImageIcon className="w-5 h-5 mr-2" />
              Browse Files
            </Button>
            <Button
              onClick={() => setShowCamera(true)}
              size="lg"
              variant="outline"
              className="border-2 border-slate-300 hover:bg-slate-50"
            >
              <Camera className="w-5 h-5 mr-2" />
              Take Photo
            </Button>
          </div>

          <p className="text-xs text-slate-400 mt-6">
            Supports JPG, PNG, and PDF files
          </p>
        </div>
      </div>

      <Dialog open={showCamera} onOpenChange={setShowCamera}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <Camera className="w-5 h-5" />
              Capture Receipt
            </DialogTitle>
          </DialogHeader>
          <div className="relative aspect-[4/3] bg-slate-900 rounded-xl overflow-hidden">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="absolute inset-0 w-full h-full object-cover"
            />
            {!isCameraReady && (
              <div className="absolute inset-0 flex items-center justify-center text-white">
                <div className="flex items-center gap-3">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white" />
                  <span>Starting camera...</span>
                </div>
              </div>
            )}
          </div>
          <div className="flex justify-end gap-3 mt-4">
            <Button variant="outline" onClick={() => setShowCamera(false)}>
              Cancel
            </Button>
            <Button
              onClick={capturePhoto}
              disabled={!isCameraReady}
              className="bg-slate-900 hover:bg-slate-800"
            >
              Capture Photo
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}