'use client';

import { useEffect, useState } from 'react';
import { Loader2, ZoomIn, ZoomOut, Maximize, Minimize } from 'lucide-react';

interface TreeNode {
  name: string;
  children?: TreeNode[];
}

export default function DocumentTreeGraph({ documentId }: { documentId: string }) {
  const [treeData, setTreeData] = useState<TreeNode | null>(null);
  const [loading, setLoading] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [isFullScreen, setIsFullScreen] = useState(false); // Naya State for Fullscreen

  useEffect(() => {
    const fetchTree = async () => {
      setLoading(true);
      try {
        const res = await fetch(`http://localhost:8000/api/documents/${documentId}/tree`, {
          headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        const data = await res.json();
        setTreeData(data);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    fetchTree();
  }, [documentId]);

  const handleZoomIn = () => setZoom(prev => Math.min(prev + 0.2, 2));
  const handleZoomOut = () => setZoom(prev => Math.max(prev - 0.2, 0.5));
  const handleReset = () => setZoom(1);
  
  // Fullscreen toggle function
  const toggleFullScreen = () => setIsFullScreen(!isFullScreen);

  const renderTree = (node: TreeNode, level = 0, isLast = false, isRoot = false) => {
    const getNodeStyle = (lvl: number, root: boolean) => {
      if (root) return 'bg-gradient-to-r from-orange-500 to-amber-500 text-white border-orange-600 shadow-orange-500/30 px-6 py-3 text-lg font-extrabold';
      if (lvl === 1) return 'bg-white text-gray-800 border-orange-200 shadow-sm font-bold px-4 py-2 text-sm';
      return 'bg-white/60 text-gray-700 border-gray-200 shadow-sm font-medium px-3 py-1.5 text-xs';
    };

    return (
      <div key={node.name} className="flex flex-col relative">
        <div className={`relative z-10 rounded-xl border flex items-center justify-center transition-all duration-300 hover:scale-105 hover:shadow-md cursor-default whitespace-nowrap ${getNodeStyle(level, isRoot)}`}>
          {node.name}
        </div>

        {node.children && node.children.length > 0 && (
          <div className="flex gap-8 mt-6 relative">
            <div className="absolute top-0 left-1/2 w-px h-6 bg-gray-300 -translate-y-6 -translate-x-1/2"></div>
            
            {node.children.length > 1 && (
              <div className="absolute top-0 left-[calc(25%)] right-[calc(25%)] h-px bg-gray-300 -translate-y-[1px]"></div>
            )}

            {node.children.map((child, idx) => (
              <div key={child.name} className="relative flex flex-col items-center">
                <div className="absolute top-0 left-1/2 w-px h-6 bg-gray-300 -translate-y-6 -translate-x-1/2"></div>
                {renderTree(child, level + 1, idx === node.children!.length - 1)}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[400px]">
        <Loader2 className="animate-spin text-orange-500 mb-4" size={40} />
        <p className="text-gray-700 font-bold animate-pulse text-lg">AI is mapping your notes...</p>
        <p className="text-gray-500 text-sm mt-2">Extracting topics and structuring them.</p>
      </div>
    );
  }

  if (!treeData || Object.keys(treeData).length === 0) {
    return (
      <div className="flex items-center justify-center h-full min-h-[400px] text-gray-500 font-medium">
        Could not generate a graph for this document. Try re-uploading.
      </div>
    );
  }

  return (
    // Dynamic Container class: Normal vs Fullscreen
    <div className={`
      ${isFullScreen 
        ? 'fixed inset-0 z-[200] w-screen h-screen bg-[#fafafa]' 
        : 'relative w-full h-full min-h-[500px] bg-[#fafafa] rounded-2xl border border-gray-100 overflow-hidden flex flex-col'
      }
    `}>
      
      {/* Toolbar (Zoom + Fullscreen) */}
      <div className="absolute top-4 right-4 z-20 flex flex-col gap-2 bg-white/90 backdrop-blur-md p-2 rounded-xl shadow-lg border border-gray-200">
        <button onClick={handleZoomIn} className="p-2 hover:bg-gray-100 rounded-lg text-gray-700 transition" title="Zoom In">
          <ZoomIn size={18} />
        </button>
        <button onClick={handleZoomOut} className="p-2 hover:bg-gray-100 rounded-lg text-gray-700 transition" title="Zoom Out">
          <ZoomOut size={18} />
        </button>
        <button onClick={handleReset} className="p-2 hover:bg-gray-100 rounded-lg text-gray-700 transition" title="Reset Zoom">
          <Maximize size={18} />
        </button>
        <div className="w-full h-px bg-gray-200 my-1"></div>
        {/* NAYA: Fullscreen Button */}
        <button onClick={toggleFullScreen} className="p-2 hover:bg-orange-100 text-orange-600 rounded-lg transition" title="Toggle Fullscreen">
          {isFullScreen ? <Minimize size={18} /> : <Maximize size={18} />}
        </button>
      </div>

      {/* Graph Area */}
      <div className={`flex-1 overflow-auto custom-scrollbar p-12 flex justify-center items-start ${isFullScreen ? 'h-screen' : ''}`}>
        <div 
          className="transition-transform duration-200 ease-out origin-top"
          style={{ transform: `scale(${zoom})` }}
        >
          {renderTree(treeData, 0, true, true)}
        </div>
      </div>

      {/* Legend */}
      <div className="absolute bottom-4 left-4 bg-white/90 backdrop-blur-md px-4 py-2 rounded-xl shadow-md border border-gray-200 flex gap-4 text-xs font-bold text-gray-600">
        <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-orange-500"></span> Document</div>
        <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full border-2 border-orange-300 bg-white"></span> Main Topic</div>
        <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full border border-gray-300 bg-white"></span> Sub-topic</div>
      </div>
    </div>
  );
}