"use client";

import { useState, useEffect } from "react";
import { apiKeyManager, ApiKeys } from "@/lib/api-keys";
import { Button } from "@/components/ui/button";
import { X, Save, Eye, EyeOff, ExternalLink } from "lucide-react";

interface ApiSettingsProps {
  onClose: () => void;
}

const API_DOCS = {
  youtube: {
    name: "YouTube Data API v3",
    url: "https://developers.google.com/youtube/v3/getting-started",
    description: "Search YouTube videos and get video details",
  },
  vimeo: {
    name: "Vimeo API",
    url: "https://developer.vimeo.com/",
    description: "Access and search Vimeo videos",
  },
  dailymotion: {
    name: "Dailymotion API",
    url: "https://developer.dailymotion.com/",
    description: "Search Dailymotion videos",
  },
};

export function ApiSettings({ onClose }: ApiSettingsProps) {
  const [keys, setKeys] = useState<ApiKeys>({});
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setKeys(apiKeyManager.getKeys());
  }, []);

  const handleKeyChange = (
    platform: keyof ApiKeys,
    value: string
  ) => {
    setKeys((prev) => ({
      ...prev,
      [platform]: value,
    }));
    setSaved(false);
  };

  const handleSave = () => {
    Object.entries(keys).forEach(([platform, key]) => {
      if (key) {
        apiKeyManager.setKey(platform as keyof ApiKeys, key);
      }
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleClear = (platform: keyof ApiKeys) => {
    setKeys((prev) => ({
      ...prev,
      [platform]: "",
    }));
    apiKeyManager.removeKey(platform);
  };

  const platforms = Object.keys(API_DOCS) as (keyof typeof API_DOCS)[];

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-card border border-border rounded-lg max-w-2xl w-full max-h-96 overflow-y-auto">
        <div className="sticky top-0 bg-card border-b border-border px-6 py-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">
            API Configuration
          </h2>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="px-6 py-4 space-y-6">
          {platforms.map((platform) => {
            const doc = API_DOCS[platform];
            const key = keys[platform] || "";
            const isVisible = showKeys[platform];

            return (
              <div key={platform} className="border border-border rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex-1">
                    <h3 className="font-semibold text-foreground capitalize">
                      {doc.name}
                    </h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      {doc.description}
                    </p>
                  </div>
                  <a
                    href={doc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-4 p-2 text-primary hover:bg-primary/10 rounded"
                  >
                    <ExternalLink className="size-4" />
                  </a>
                </div>

                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type={isVisible ? "text" : "password"}
                      value={key}
                      onChange={(e) => handleKeyChange(platform, e.target.value)}
                      placeholder={`Enter ${platform} API key`}
                      className="w-full px-3 py-2 bg-background border border-border rounded text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                    <button
                      onClick={() =>
                        setShowKeys((prev) => ({
                          ...prev,
                          [platform]: !prev[platform],
                        }))
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {isVisible ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                  {key && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleClear(platform)}
                    >
                      Clear
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="sticky bottom-0 bg-card border-t border-border px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {saved && (
              <span className="text-sm text-green-500">Saved successfully</span>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button onClick={handleSave} className="flex items-center gap-2">
              <Save className="size-4" />
              Save Keys
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
