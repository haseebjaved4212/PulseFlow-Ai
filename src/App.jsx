import React, { useEffect, useState } from "react";
import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import DashboardOverview from "./components/DashboardOverview";
import AiCopyGenerator from "./components/AiCopyGenerator";
import PublishingCalendar from "./components/PublishingCalendar";
import QueueManager from "./components/QueueManager";
import AutomationPanel from "./components/AutomationPanel";
import PostModal from "./components/PostModal";
import Toast from "./components/Toast";
import { useLocalStorage } from "./hooks/useLocalStorage";
import {
  INITIAL_POSTS,
  INITIAL_AUTOMATION_RULES,
  PLATFORMS,
} from "./data/seedData";
import {
  defaultScheduleForDate,
  getTimeFromISO,
  toDateKey,
} from "./utils/dateUtils";

export default function App() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [theme, setTheme] = useLocalStorage("pulseflow_theme", "light");
  const [posts, setPosts] = useLocalStorage(
    "pulseflow_posts_v1",
    INITIAL_POSTS,
  );
  const [rules, setRules] = useLocalStorage(
    "pulseflow_rules_v1",
    INITIAL_AUTOMATION_RULES,
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPost, setEditingPost] = useState(null);
  const [toastMsg, setToastMsg] = useState("");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const showToast = (msg) => {
    setToastMsg(msg);
    window.clearTimeout(window.__pulseflowToastTimer);
    window.__pulseflowToastTimer = window.setTimeout(() => {
      setToastMsg("");
    }, 3000);
  };

  const openNewPostModal = (dateKey) => {
    const targetDate = dateKey || toDateKey(new Date());
    setEditingPost({
      title: "",
      platform: "linkedin",
      status: "scheduled",
      scheduledAt: defaultScheduleForDate(targetDate, "10:00"),
      content: "",
      aiGenerated: false,
    });
    setModalOpen(true);
  };

  const openEditPostModal = (post) => {
    setEditingPost(post);
    setModalOpen(true);
  };

  const handleSavePost = (savedPost) => {
    setPosts((prev) => {
      const exists = prev.some((p) => p.id === savedPost.id);
      if (exists) {
        return prev.map((p) => (p.id === savedPost.id ? savedPost : p));
      }
      return [savedPost, ...prev];
    });
    setModalOpen(false);
    setEditingPost(null);
    showToast("Post saved to publishing queue.");
  };

  const handleDeletePost = (postId) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    setModalOpen(false);
    setEditingPost(null);
    showToast("Post removed from queue.");
  };

  const handleDuplicatePost = (post) => {
    const cloned = {
      ...post,
      id: `post-${Date.now()}`,
      title: `${post.title} (Copy)`,
      status: "draft",
    };
    setPosts((prev) => [cloned, ...prev]);
    showToast("Post duplicated as a draft.");
  };

  const handlePublishNow = (postId) => {
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              status: "published",
              scheduledAt: new Date().toISOString().slice(0, 16),
            }
          : p,
      ),
    );
    showToast("Post published immediately.");
  };

  const handleReschedulePost = (postId, newDateKey) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const time = getTimeFromISO(p.scheduledAt);
        return { ...p, scheduledAt: `${newDateKey}T${time}` };
      }),
    );
    showToast(`Post rescheduled to ${newDateKey}.`);
  };

  const handleScheduleFromAi = ({ title, platform, content }) => {
    const smartTimeRule = rules.find((r) => r.id === "rule-1" && r.enabled);
    const recommendedTime = smartTimeRule
      ? PLATFORMS[platform]?.recommendedTime || "10:00"
      : "10:00";
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    setEditingPost({
      title,
      platform,
      status: "scheduled",
      scheduledAt: defaultScheduleForDate(toDateKey(tomorrow), recommendedTime),
      content,
      aiGenerated: true,
    });
    setModalOpen(true);
  };

  const handleSaveDraftFromAi = ({ title, platform, content }) => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const draftPost = {
      id: `post-${Date.now()}`,
      title,
      platform,
      status: "draft",
      scheduledAt: defaultScheduleForDate(toDateKey(tomorrow), "10:00"),
      content,
      aiGenerated: true,
    };
    setPosts((prev) => [draftPost, ...prev]);
    showToast("AI draft saved to your queue.");
  };

  const handleToggleRule = (ruleId) => {
    setRules((prev) =>
      prev.map((r) => (r.id === ruleId ? { ...r, enabled: !r.enabled } : r)),
    );
    showToast("Automation rule updated.");
  };

  const handleRunRuleNow = (ruleId) => {
    setRules((prev) =>
      prev.map((r) => (r.id === ruleId ? { ...r, runs: r.runs + 1 } : r)),
    );
    showToast("Automation rule executed successfully.");
  };

  const counts = {
    scheduled: posts.filter((p) => p.status === "scheduled").length,
    queue: posts.filter((p) => p.status === "scheduled" || p.status === "draft")
      .length,
    draft: posts.filter((p) => p.status === "draft").length,
    activeRules: rules.filter((r) => r.enabled).length,
  };

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        counts={counts}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="main-area">
        <Header
          activeTab={activeTab}
          theme={theme}
          onToggleTheme={() => setTheme(theme === "dark" ? "light" : "dark")}
          onNewPost={() => openNewPostModal()}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="page-content">
          {activeTab === "dashboard" && (
            <DashboardOverview
              posts={posts}
              rules={rules}
              onNavigate={setActiveTab}
              onEditPost={openEditPostModal}
            />
          )}

          {activeTab === "ai-generator" && (
            <AiCopyGenerator
              onScheduleFromAi={handleScheduleFromAi}
              onSaveDraftFromAi={handleSaveDraftFromAi}
              onNotify={showToast}
            />
          )}

          {activeTab === "calendar" && (
            <PublishingCalendar
              posts={posts}
              onSelectDateToCreate={(dateKey) => openNewPostModal(dateKey)}
              onEditPost={openEditPostModal}
              onReschedulePost={handleReschedulePost}
            />
          )}

          {activeTab === "queue" && (
            <QueueManager
              posts={posts}
              onEditPost={openEditPostModal}
              onDeletePost={handleDeletePost}
              onDuplicatePost={handleDuplicatePost}
              onPublishNow={handlePublishNow}
              onNotify={showToast}
            />
          )}

          {activeTab === "automation" && (
            <AutomationPanel
              rules={rules}
              onToggleRule={handleToggleRule}
              onRunRuleNow={handleRunRuleNow}
            />
          )}
        </main>
      </div>

      <PostModal
        isOpen={modalOpen}
        initialPost={editingPost}
        onClose={() => {
          setModalOpen(false);
          setEditingPost(null);
        }}
        onSave={handleSavePost}
        onDelete={handleDeletePost}
      />

      <Toast message={toastMsg} />
    </div>
  );
}
