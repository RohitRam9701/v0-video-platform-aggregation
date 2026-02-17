"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Play,
  Upload,
  TrendingUp,
  Users,
  Zap,
  Shield,
  Globe,
  Sparkles,
  ArrowRight,
  Heart,
  Eye,
  Star,
  MonitorPlay,
  BarChart3,
  Layers,
  Rocket,
} from "lucide-react";

const featuredContent = [
  {
    title: "Welcome to OmniVid Originals",
    creator: "OmniVid Team",
    views: "1.2M",
    likes: "89K",
    tag: "Featured",
  },
  {
    title: "Cross-Platform Content Strategy in 2026",
    creator: "Creator Academy",
    views: "456K",
    likes: "34K",
    tag: "Education",
  },
  {
    title: "The Art of Short-Form Storytelling",
    creator: "Film School Online",
    views: "890K",
    likes: "67K",
    tag: "Tutorial",
  },
  {
    title: "Behind the Scenes: Multi-Platform Creators",
    creator: "OmniVid Docs",
    views: "234K",
    likes: "18K",
    tag: "Documentary",
  },
  {
    title: "Music Mashup: Trending Sounds Worldwide",
    creator: "Global Beats",
    views: "3.4M",
    likes: "210K",
    tag: "Music",
  },
  {
    title: "AI Video Editing: The Complete Guide",
    creator: "Tech Tutorials",
    views: "678K",
    likes: "52K",
    tag: "Technology",
  },
];

const platformFeatures = [
  {
    icon: Globe,
    title: "Multi-Platform Publishing",
    description: "Upload once, publish to YouTube, TikTok, Instagram, and 50+ platforms simultaneously",
  },
  {
    icon: BarChart3,
    title: "Unified Analytics",
    description: "Track views, engagement, and growth across all your connected platforms in real-time",
  },
  {
    icon: Shield,
    title: "Creator-First Revenue",
    description: "Keep 90% of ad revenue with our transparent monetization and direct tipping model",
  },
  {
    icon: Users,
    title: "Cross-Platform Community",
    description: "Build your audience across platforms with unified comments and engagement tools",
  },
  {
    icon: Layers,
    title: "Content Aggregation",
    description: "Pull your content from all platforms into one feed for your audience to discover",
  },
  {
    icon: Rocket,
    title: "AI-Powered Distribution",
    description: "Smart algorithms determine the best time and platform to maximize your content reach",
  },
];

export function OriginalPlatform() {
  const [email, setEmail] = useState("");

  return (
    <div className="min-h-full">
      {/* Hero section */}
      <section className="relative overflow-hidden border-b border-border">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--primary)_0%,_transparent_50%)] opacity-[0.08]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,_oklch(0.65_0.15_340)_0%,_transparent_40%)] opacity-[0.04]" />
        <div className="relative mx-auto max-w-5xl px-6 py-16 text-center lg:py-24">
          <Badge className="mb-6 border-primary/30 bg-primary/10 text-primary gap-1.5 px-3 py-1">
            <Sparkles className="size-3" />
            Now in Public Beta
          </Badge>
          <h1 className="mb-4 text-balance text-4xl font-bold tracking-tight text-foreground lg:text-6xl">
            Your Videos.{" "}
            <span className="text-primary">Every Platform.</span>{" "}
            <br className="hidden md:block" />
            One Home.
          </h1>
          <p className="mx-auto mb-8 max-w-2xl text-pretty text-lg leading-relaxed text-muted-foreground">
            OmniVid is more than an aggregator. Create, publish, and monetize
            your content across 50+ video platforms from a single, powerful creator
            studio.
          </p>
          <div className="mx-auto flex max-w-md items-center gap-2">
            <Input
              placeholder="Enter your email to get early access"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11 bg-background/50"
            />
            <Button size="lg" className="shrink-0 gap-2 glow-primary">
              Join Beta
              <ArrowRight className="size-4" />
            </Button>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Free for creators. No credit card required.
          </p>

          {/* Stats */}
          <div className="mt-14 grid grid-cols-2 gap-6 md:grid-cols-4">
            {[
              { value: "50+", label: "Connected Platforms" },
              { value: "2M+", label: "Creators" },
              { value: "500M+", label: "Videos Served" },
              { value: "90%", label: "Revenue Share" },
            ].map((stat) => (
              <div key={stat.label} className="flex flex-col items-center gap-1">
                <span className="text-3xl font-bold text-foreground lg:text-4xl">
                  {stat.value}
                </span>
                <span className="text-sm text-muted-foreground">
                  {stat.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-b border-border py-16">
        <div className="mx-auto max-w-5xl px-6">
          <div className="text-center mb-10">
            <h2 className="mb-2 text-2xl font-bold text-foreground">
              Why Creators Choose OmniVid
            </h2>
            <p className="text-muted-foreground">
              Everything you need to dominate every video platform
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {platformFeatures.map((feature) => (
              <div
                key={feature.title}
                className="rounded-xl border border-border bg-card p-6 transition-all hover:border-primary/30 platform-card-hover"
              >
                <div className="mb-3 flex size-10 items-center justify-center rounded-lg bg-primary/10">
                  <feature.icon className="size-5 text-primary" />
                </div>
                <h3 className="mb-1.5 font-semibold text-foreground">
                  {feature.title}
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured content */}
      <section className="py-16">
        <div className="mx-auto max-w-5xl px-6">
          <div className="mb-8 flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-foreground">
                OmniVid Originals
              </h2>
              <p className="text-sm text-muted-foreground">
                Exclusive content from our creator community
              </p>
            </div>
            <Button variant="outline" className="gap-2">
              View All
              <ArrowRight className="size-4" />
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featuredContent.map((video, i) => (
              <article
                key={i}
                className="group cursor-pointer overflow-hidden rounded-xl border border-border bg-card transition-all hover:border-primary/30 platform-card-hover"
              >
                <div className="relative aspect-video bg-gradient-to-br from-primary/15 to-primary/5">
                  <div className="absolute left-3 top-3">
                    <Badge className="border-0 bg-primary text-primary-foreground text-[10px]">
                      {video.tag}
                    </Badge>
                  </div>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="flex size-12 items-center justify-center rounded-full bg-foreground/10 backdrop-blur-sm transition-transform group-hover:scale-110">
                      <Play className="ml-0.5 size-5 fill-foreground/80 text-foreground/80" />
                    </div>
                  </div>
                  <div className="absolute bottom-0 left-0 right-0 flex items-center gap-1 bg-gradient-to-t from-background/80 to-transparent p-3 pt-8">
                    <Star className="size-3 fill-primary text-primary" />
                    <span className="text-xs font-medium text-foreground">
                      OmniVid Original
                    </span>
                  </div>
                </div>
                <div className="p-3">
                  <h3 className="mb-1 line-clamp-2 text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                    {video.title}
                  </h3>
                  <p className="mb-2 text-xs text-muted-foreground">
                    {video.creator}
                  </p>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Eye className="size-3" />
                      {video.views}
                    </span>
                    <span className="flex items-center gap-1">
                      <Heart className="size-3" />
                      {video.likes}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* CTA section */}
      <section className="border-t border-border bg-card/50 py-16">
        <div className="mx-auto max-w-2xl px-6 text-center">
          <MonitorPlay className="mx-auto mb-4 size-10 text-primary" />
          <h2 className="mb-4 text-2xl font-bold text-foreground">
            Ready to Unify Your Video Presence?
          </h2>
          <p className="mb-6 text-muted-foreground leading-relaxed">
            Join thousands of creators who publish to all platforms from one
            place. Start building your multi-platform audience today.
          </p>
          <div className="flex items-center justify-center gap-3">
            <Button size="lg" className="gap-2 glow-primary">
              <Upload className="size-4" />
              Start Creating
            </Button>
            <Button variant="outline" size="lg">
              Learn More
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
