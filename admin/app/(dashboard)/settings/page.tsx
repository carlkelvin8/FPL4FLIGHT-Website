"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { validatePasswordComplexity } from "@pilotforms/shared";

type Tab = "profile" | "security";
const CROP_VIEW_SIZE = 240;
const AVATAR_OUTPUT_SIZE = 512;

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<Tab>("profile");

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-runway-900">Settings</h1>
        <p className="mt-1 text-sm text-runway-500">Manage your profile, avatar, and security settings.</p>
      </div>

      <div className="border-b border-runway-200">
        <nav className="-mb-px flex gap-6">
          <button
            onClick={() => setActiveTab("profile")}
            className={`pb-3 text-sm font-medium transition-colors ${
              activeTab === "profile"
                ? "border-b-2 border-brand-600 text-brand-600"
                : "border-b-2 border-transparent text-runway-500 hover:text-runway-700"
            }`}
          >
            Profile
          </button>
          <button
            onClick={() => setActiveTab("security")}
            className={`pb-3 text-sm font-medium transition-colors ${
              activeTab === "security"
                ? "border-b-2 border-brand-600 text-brand-600"
                : "border-b-2 border-transparent text-runway-500 hover:text-runway-700"
            }`}
          >
            Security
          </button>
        </nav>
      </div>

      {activeTab === "profile" && <ProfileSection />}
      {activeTab === "security" && <SecuritySection />}
    </section>
  );
}

function ProfileSection() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [cropSource, setCropSource] = useState<string | null>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [cropZoom, setCropZoom] = useState(1);
  const [cropDimensions, setCropDimensions] = useState<{ width: number; height: number } | null>(null);
  const [cropOffset, setCropOffset] = useState({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cropImageRef = useRef<HTMLImageElement>(null);
  const cropDrag = useRef<{ pointerId: number; x: number; y: number; offsetX: number; offsetY: number } | null>(null);
  const savedEmail = useRef("");
  const cropScale = cropDimensions
    ? Math.max(CROP_VIEW_SIZE / cropDimensions.width, CROP_VIEW_SIZE / cropDimensions.height) * cropZoom
    : 1;

  useEffect(() => () => {
    if (cropSource) URL.revokeObjectURL(cropSource);
  }, [cropSource]);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const res = await fetch("/api/v1/profile", { cache: "no-store", signal: controller.signal });
        if (!res.ok) throw new Error("Unable to load profile");
        const json = await res.json();
        const currentUser = json.data;
        if (currentUser && !controller.signal.aborted) {
          setUserId(currentUser.id);
          setName(currentUser.full_name ?? "");
          setEmail(currentUser.email ?? "");
          savedEmail.current = currentUser.email ?? "";
          setPendingEmail(currentUser.pending_email ?? null);
          setAvatarUrl(currentUser.avatar_url ?? null);
          router.refresh();
        }
      } catch (e) {
        if (!controller.signal.aborted) setMessage({ type: "error", text: e instanceof Error ? e.message : "Unable to load profile" });
      }
    };
    void load();
    return () => controller.abort();
  }, [router]);

  useEffect(() => {
    if (!pendingEmail) return;
    const controller = new AbortController();
    let checking = false;
    const checkConfirmation = async () => {
      if (saving || uploading || checking || document.visibilityState === "hidden") return;
      checking = true;
      try {
        const response = await fetch("/api/v1/profile", { cache: "no-store", signal: controller.signal });
        if (!response.ok) return;
        const { data } = await response.json();
        if (controller.signal.aborted) return;
        if (data.email !== savedEmail.current) {
          const previousEmail = savedEmail.current;
          savedEmail.current = data.email;
          // Keep any new email draft typed while waiting for confirmation.
          setEmail((draft) => draft === previousEmail ? data.email : draft);
          setPendingEmail(data.pending_email ?? null);
          setMessage({ type: "success", text: "Email change confirmed." });
          router.refresh();
        }
      } catch {
        // A transient background request must not discard the current form.
      } finally {
        checking = false;
      }
    };
    const onReturn = () => { void checkConfirmation(); };
    window.addEventListener("focus", onReturn);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      controller.abort();
      window.removeEventListener("focus", onReturn);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, [pendingEmail, saving, uploading, router]);

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!new Set(["image/jpeg", "image/png", "image/webp"]).has(file.type) || file.size > 5 * 1024 * 1024) {
      setMessage({ type: "error", text: "Choose a JPEG, PNG, or WebP image up to 5 MB." });
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setMessage(null);
    setCropFile(file);
    setCropSource(URL.createObjectURL(file));
    setCropZoom(1);
    setCropDimensions(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function centerCropImage(e: React.SyntheticEvent<HTMLImageElement>) {
    const image = e.currentTarget;
    setCropDimensions({ width: image.naturalWidth, height: image.naturalHeight });
    const scale = Math.max(CROP_VIEW_SIZE / image.naturalWidth, CROP_VIEW_SIZE / image.naturalHeight);
    setCropOffset({
      x: (CROP_VIEW_SIZE - image.naturalWidth * scale) / 2,
      y: (CROP_VIEW_SIZE - image.naturalHeight * scale) / 2,
    });
  }

  function clampCropOffset(x: number, y: number) {
    if (!cropDimensions) return { x, y };
    return {
      x: Math.max(CROP_VIEW_SIZE - cropDimensions.width * cropScale, Math.min(0, x)),
      y: Math.max(CROP_VIEW_SIZE - cropDimensions.height * cropScale, Math.min(0, y)),
    };
  }

  async function handleCropAndUpload() {
    const image = cropImageRef.current;
    if (!image || !cropFile || !cropDimensions) return;
    setUploading(true);
    setMessage(null);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = AVATAR_OUTPUT_SIZE;
      canvas.height = AVATAR_OUTPUT_SIZE;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Unable to crop this photo.");

      const sourceSize = CROP_VIEW_SIZE / cropScale;
      const sourceX = Math.max(0, Math.min(cropDimensions.width - sourceSize, -cropOffset.x / cropScale));
      const sourceY = Math.max(0, Math.min(cropDimensions.height - sourceSize, -cropOffset.y / cropScale));
      context.drawImage(image, sourceX, sourceY, sourceSize, sourceSize, 0, 0, AVATAR_OUTPUT_SIZE, AVATAR_OUTPUT_SIZE);
      const croppedBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Unable to crop this photo.")), "image/jpeg", 0.92);
      });

      const formData = new FormData();
      formData.append("file", new File([croppedBlob], "avatar.jpg", { type: "image/jpeg" }));
      const res = await fetch("/api/v1/profile/avatar", { method: "POST", body: formData });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Upload failed");
      setAvatarUrl(json.data.avatar_url);
      setCropSource(null);
      setCropFile(null);
      router.refresh();
      setMessage({ type: "success", text: "Avatar updated." });
    } catch (e) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Upload failed" });
    } finally {
      setUploading(false);
    }
  }

  async function handleRemoveAvatar() {
    setUploading(true);
    setMessage(null);
    try {
      const res = await fetch("/api/v1/profile/avatar", { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Delete failed");
      setAvatarUrl(null);
      router.refresh();
      setMessage({ type: "success", text: "Avatar removed." });
    } catch (e) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Delete failed" });
    } finally {
      setUploading(false);
    }
  }

  async function handleSave() {
    if (!userId) return;
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/v1/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: name, email }),
      });
      const json = await res.json();
      if (json.data) {
        setName(json.data.full_name);
        setEmail(json.data.email);
        savedEmail.current = json.data.email;
        setPendingEmail(json.data.pending_email ?? null);
        router.refresh();
      }
      if (!res.ok) throw new Error(json.error ?? "Save failed");
      setMessage({ type: "success", text: json.data.pending_email
        ? "Name updated. Check your inbox to confirm your email change."
        : "Profile updated." });
    } catch (e) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Save failed" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-xl border border-runway-200 bg-white p-6">
      <h2 className="text-sm font-semibold text-runway-900">Profile Picture</h2>
      <p className="mt-1 text-xs text-runway-500">Upload a photo to personalize your account.</p>

      <div className="mt-5 flex items-center gap-6">
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-runway-200">
          {avatarUrl ? (
            <img src={avatarUrl} alt="Avatar" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-400 to-brand-600 text-2xl font-bold text-white">
              {(name || "A").charAt(0).toUpperCase()}
            </div>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <label className="cursor-pointer rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-700 disabled:opacity-50">
            {uploading ? "Uploading..." : "Choose Photo"}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileUpload}
              disabled={uploading}
              className="hidden"
            />
          </label>
          {avatarUrl && (
            <button
              onClick={handleRemoveAvatar}
              disabled={uploading}
              className="text-sm font-medium text-red-600 transition-colors hover:text-red-700 disabled:opacity-50"
            >
              Remove
            </button>
          )}
        </div>
      </div>

      {message && (
        <div className={`mt-4 rounded-lg px-4 py-3 text-sm ${message.type === "success" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
          {message.text}
        </div>
      )}

      {cropSource && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4" role="presentation">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="avatar-crop-title">
            <h2 id="avatar-crop-title" className="text-lg font-semibold text-runway-900">Crop profile photo</h2>
            <p className="mt-1 text-sm text-runway-500">Drag to position the photo, then adjust the zoom.</p>
            <div
              className="mx-auto mt-5 h-[240px] w-[240px] touch-none overflow-hidden rounded-full bg-runway-100 ring-4 ring-white shadow-md"
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                cropDrag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, offsetX: cropOffset.x, offsetY: cropOffset.y };
              }}
              onPointerMove={(event) => {
                const drag = cropDrag.current;
                if (!drag || drag.pointerId !== event.pointerId) return;
                setCropOffset(clampCropOffset(drag.offsetX + event.clientX - drag.x, drag.offsetY + event.clientY - drag.y));
              }}
              onPointerUp={(event) => {
                if (cropDrag.current?.pointerId === event.pointerId) cropDrag.current = null;
              }}
              onPointerCancel={() => { cropDrag.current = null; }}
            >
              <img
                ref={cropImageRef}
                src={cropSource}
                alt="Crop preview"
                draggable={false}
                onLoad={centerCropImage}
                className="pointer-events-none max-w-none select-none"
                style={{ position: "relative", left: cropOffset.x, top: cropOffset.y, width: cropDimensions ? cropDimensions.width * cropScale : "auto", height: cropDimensions ? cropDimensions.height * cropScale : "auto" }}
              />
            </div>
            <label className="mt-6 block text-sm font-medium text-runway-700" htmlFor="avatar-crop-zoom">Zoom</label>
            <input id="avatar-crop-zoom" type="range" min="1" max="3" step="0.01" value={cropZoom} onChange={(event) => setCropZoom(Number(event.target.value))} className="mt-2 w-full accent-brand-600" />
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => { setCropSource(null); setCropFile(null); }} disabled={uploading} className="rounded-lg border border-runway-300 px-4 py-2 text-sm font-medium text-runway-700 hover:bg-runway-50 disabled:opacity-50">Cancel</button>
              <button type="button" onClick={handleCropAndUpload} disabled={uploading || !cropDimensions} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50">{uploading ? "Uploading…" : "Use photo"}</button>
            </div>
          </div>
        </div>
      )}

      <div className="mt-6 space-y-4 border-t border-runway-100 pt-6">
        <h2 className="text-sm font-semibold text-runway-900">Profile Information</h2>
        <div>
          <label className="block text-sm font-medium text-runway-700">Full Name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={!userId || saving}
            className="mt-1 w-full max-w-md rounded-lg border border-runway-300 px-3 py-2 text-sm focus:border-brand-400 focus:outline-none focus:ring-1 focus:ring-brand-400"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-runway-700">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={!userId || saving}
            className="mt-1 w-full max-w-md rounded-lg border border-runway-300 px-3 py-2 text-sm focus:border-brand-400 focus:outline-none focus:ring-1 focus:ring-brand-400"
          />
          <p className="mt-1 text-xs text-runway-400">{pendingEmail
            ? `Pending email change to ${pendingEmail}. Check your inbox to confirm.`
            : "Email changes may require confirmation from your inbox."}</p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving || !userId}
          className="rounded-lg bg-brand-600 px-6 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-700 disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </div>
    </div>
  );
}

function SecuritySection() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changing, setChanging] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  async function handleChangePassword() {
    setMessage(null);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setMessage({ type: "error", text: "All fields are required." });
      return;
    }

    if (newPassword !== confirmPassword) {
      setMessage({ type: "error", text: "New passwords do not match." });
      return;
    }

    const passwordError = validatePasswordComplexity(newPassword);
    if (passwordError) {
      setMessage({ type: "error", text: passwordError });
      return;
    }

    setChanging(true);
    try {
      const res = await fetch("/api/v1/profile/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to change password");
      setMessage({ type: "success", text: "Password changed successfully." });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (e) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Failed to change password" });
    } finally {
      setChanging(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-runway-200 bg-white p-6">
        <h2 className="text-sm font-semibold text-runway-900">Change Password</h2>
        <p className="mt-1 text-xs text-runway-500">Update your password to keep your account secure.</p>

        {message && (
          <div className={`mt-4 rounded-lg px-4 py-3 text-sm ${message.type === "success" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
            {message.text}
          </div>
        )}

        <div className="mt-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-runway-700">Current Password</label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="mt-1 w-full max-w-md rounded-lg border border-runway-300 px-3 py-2 text-sm focus:border-brand-400 focus:outline-none focus:ring-1 focus:ring-brand-400"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-runway-700">New Password</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="mt-1 w-full max-w-md rounded-lg border border-runway-300 px-3 py-2 text-sm focus:border-brand-400 focus:outline-none focus:ring-1 focus:ring-brand-400"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-runway-700">Confirm New Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1 w-full max-w-md rounded-lg border border-runway-300 px-3 py-2 text-sm focus:border-brand-400 focus:outline-none focus:ring-1 focus:ring-brand-400"
            />
          </div>
          <button
            onClick={handleChangePassword}
            disabled={changing}
            className="rounded-lg bg-brand-600 px-6 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-700 disabled:opacity-50"
          >
            {changing ? "Changing..." : "Change Password"}
          </button>
        </div>
      </div>
    </div>
  );
}
