/**
 * ------------------------------------------------------------------
 * AboutSettings
 * ------------------------------------------------------------------
 * Tab About: hero (logo, tên, tagline), 2 card liên kết (mã nguồn mở,
 * issues), giới thiệu Zen + lưới 4 tính năng cốt lõi và card đội ngũ
 * phát triển.
 * ------------------------------------------------------------------
 */

import React from "react";
import {
  Bug,
  Folder,
  Layers,
  Mail,
  FileText,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";

const REPO_URL = "https://github.com/KhanhRomVN/Zen";

const BLUE = "#4c9dfb";
const TEAL = "#2dd4bf";
const GREEN = "#34d399";
const VIOLET = "#a78bfa";
const YELLOW = "#facc15";

const soft = (color: string, pct = 16) =>
  `color-mix(in srgb, ${color} ${pct}%, transparent)`;

interface Developer {
  initials: string;
  name: string;
  role: string;
  username: string;
  email?: string;
  accent: string;
}

const DEVELOPERS: Developer[] = [
  {
    initials: "KR",
    name: "KhanhRomVN",
    role: "Author · architecture & backend agent",
    username: "KhanhRomVN",
    email: "khanhromvn@gmail.com",
    accent: BLUE,
  },
  {
    initials: "BC",
    name: "BlackCandy001",
    role: "Co-developer",
    username: "BlackCandy001",
    accent: VIOLET,
  },
];

interface Feature {
  icon: React.ElementType;
  color: string;
  title: string;
  description: string;
}

const FEATURES: Feature[] = [
  {
    icon: Layers,
    color: BLUE,
    title: "Any LLM provider",
    description: "DeepSeek, Claude, Gemini, Qwen, OpenAI, Ollama and more.",
  },
  {
    icon: FileText,
    color: TEAL,
    title: "Agentic editing",
    description:
      "The AI reads and edits files and runs commands. You approve each action.",
  },
  {
    icon: ShieldCheck,
    color: GREEN,
    title: "Permission modes",
    description: "Full Access, Approval or Read Only. You set the autonomy.",
  },
  {
    icon: RotateCcw,
    color: VIOLET,
    title: "Checkpoint & Revert",
    description: "Every edit is checkpointed. View the diff or undo in one click.",
  },
];

const SectionTitle: React.FC<{ title: string; subtitle?: string }> = ({
  title,
  subtitle,
}) => (
  <div
    style={{
      display: "flex",
      flexDirection: "column",
      gap: 2,
      marginBottom: 10,
    }}
  >
    <span
      style={{ fontSize: 13, fontWeight: 600, color: "var(--primary-text)" }}
    >
      {title}
    </span>
    {subtitle && <span className="zs-hint">{subtitle}</span>}
  </div>
);

const FeatureItem: React.FC<{ feature: Feature }> = ({ feature }) => {
  const Icon = feature.icon;
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 10,
        minWidth: 0,
        padding: 12,
        borderRadius: 10,
        background: "var(--input-bg)",
      }}
    >
      <div
        style={{
          width: 30,
          height: 30,
          flexShrink: 0,
          borderRadius: 8,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: feature.color,
          background: soft(feature.color),
        }}
      >
        <Icon size={16} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <span
          style={{ fontSize: 13, fontWeight: 600, color: "var(--primary-text)" }}
        >
          {feature.title}
        </span>
        <span className="zs-hint">{feature.description}</span>
      </div>
    </div>
  );
};

const Avatar: React.FC<{ dev: Developer }> = ({ dev }) => {
  const [failed, setFailed] = React.useState(false);
  const box: React.CSSProperties = {
    width: 40,
    height: 40,
    flexShrink: 0,
    borderRadius: 10,
    overflow: "hidden",
  };

  if (!failed) {
    return (
      <img
        src={`https://github.com/${dev.username}.png?size=80`}
        alt={dev.name}
        width={40}
        height={40}
        draggable={false}
        onError={() => setFailed(true)}
        style={{ ...box, objectFit: "cover", background: soft(dev.accent, 18) }}
      />
    );
  }
  return (
    <div
      style={{
        ...box,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 12.5,
        fontWeight: 700,
        color: dev.accent,
        background: soft(dev.accent, 18),
      }}
    >
      {dev.initials}
    </div>
  );
};

const LinkCard: React.FC<{
  href: string;
  icon: React.ReactNode;
  color: string;
  title: string;
  subtitle: string;
}> = ({ href, icon, color, title, subtitle }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    style={{
      flex: 1,
      minWidth: 150,
      display: "flex",
      alignItems: "center",
      gap: 10,
      padding: 10,
      borderRadius: 10,
      textDecoration: "none",
      boxSizing: "border-box",
      background: "var(--input-bg)",
    }}
  >
    <div
      style={{
        width: 32,
        height: 32,
        flexShrink: 0,
        borderRadius: 8,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color,
        background: soft(color),
      }}
    >
      {icon}
    </div>
    <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
      <span
        style={{
          fontSize: 13,
          fontWeight: 600,
          color: "var(--primary-text)",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {title}
      </span>
      <span
        className="zs-hint"
        style={{
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {subtitle}
      </span>
    </div>
  </a>
);

const AboutSettings: React.FC = () => {
  const imagesUri =
    (window as Window & { __zenImagesUri?: string }).__zenImagesUri ?? "";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 10,
          padding: "20px 12px",
        }}
      >
        {imagesUri && (
          <img
            src={`${imagesUri}/icon.png`}
            alt="Zen Logo"
            style={{
              width: 58,
              height: 58,
              objectFit: "contain",
              borderRadius: 14,
            }}
          />
        )}
        <div
          style={{
            fontSize: 22,
            fontWeight: 800,
            letterSpacing: "-0.02em",
            lineHeight: 1,
            color: "var(--primary-text)",
          }}
        >
          Zen
        </div>
        <p
          style={{
            margin: 0,
            fontSize: 13,
            color: "var(--secondary-text)",
            textAlign: "center",
            maxWidth: "32ch",
            lineHeight: 1.5,
          }}
        >
          AI-powered coding assistant extension for VSCode
        </p>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <LinkCard
          href={REPO_URL}
          icon={<Folder size={16} />}
          color={BLUE}
          title="Open source"
          subtitle="View source on GitHub"
        />
        <LinkCard
          href={`${REPO_URL}/issues`}
          icon={<Bug size={16} />}
          color={YELLOW}
          title="Issues"
          subtitle="Report bugs & requests"
        />
      </div>

      <div>
        <SectionTitle title="What is Zen?" />
        <p
          style={{
            margin: "0 0 18px",
            fontSize: 13,
            lineHeight: 1.6,
            color: "var(--secondary-text)",
          }}
        >
          Zen brings AI chat into your VSCode sidebar. Connect any LLM provider,
          chat about your code, let the AI edit files and run commands, and
          track every change without leaving your editor. No subscription, no
          lock-in.
        </p>
        <SectionTitle title="Core features" />
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, 1fr)",
            gap: 8,
          }}
        >
          {FEATURES.map((f) => (
            <FeatureItem key={f.title} feature={f} />
          ))}
        </div>
      </div>

      <div>
        <SectionTitle
          title="Development team"
          subtitle="The people who write and maintain Zen."
        />
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {DEVELOPERS.map((dev) => (
            <div
              key={dev.name}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                minWidth: 0,
                padding: 10,
                borderRadius: 10,
                background: "var(--input-bg)",
              }}
            >
              <Avatar dev={dev} />
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 2,
                  minWidth: 0,
                }}
              >
                <span
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: "var(--primary-text)",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {dev.name}
                </span>
                <span className="zs-hint">{dev.role}</span>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: "2px 14px",
                    marginTop: 2,
                  }}
                >
                  <a
                    className="zs-link"
                    href={`https://github.com/${dev.username}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Folder size={11} />
                    github.com/{dev.username}
                  </a>
                  {dev.email && (
                    <a className="zs-link" href={`mailto:${dev.email}`}>
                      <Mail size={11} />
                      {dev.email}
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AboutSettings;