import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check } from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { AuthDialog } from "@/components/AuthDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { pickWorkspace } from "@/lib/mcp/logic";
import { endOfListOrder, parseQuickList } from "@/lib/quick-add";
import { stayHereAuth } from "@/lib/return-auth";
import { takeReturnPath } from "@/lib/oauth-return-path";

async function loadDefaultWorkspace(userId: string): Promise<string | null> {
  const [members, profile] = await Promise.all([
    supabase.from("workspace_members").select("workspace_id").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("profiles").select("default_workspace_id").eq("id", userId).maybeSingle(),
  ]);
  if (members.error) throw members.error;
  if (profile.error) throw profile.error;
  const choice = pickWorkspace((members.data ?? []).map((m) => m.workspace_id), profile.data?.default_workspace_id);
  return choice.ok === true ? choice.workspaceId : null;
}

export default function QuickAdd() {
  const [params] = useSearchParams();
  const list = parseQuickList(params.get("list"));
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [authOpen, setAuthOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [added, setAdded] = useState<string[]>([]);

  const returnTo = `/add?list=${list}`;
  const auth = stayHereAuth(returnTo);
  const userId = session?.user.id;

  useEffect(() => {
    takeReturnPath(); // arrived: a remembered return path is no longer needed
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session === null) setAuthOpen(true);
    if (session) {
      setAuthOpen(false);
      inputRef.current?.focus();
    }
  }, [session]);

  const workspace = useQuery({
    queryKey: ["quick-add-workspace", userId],
    queryFn: () => loadDefaultWorkspace(userId!),
    enabled: !!userId,
  });

  const add = useMutation({
    mutationFn: async (text: string) => {
      const workspaceId = workspace.data;
      if (!userId || !workspaceId) throw new Error("No household yet");
      const { data: last, error: orderError } = await supabase
        .from("tasks")
        .select("order")
        .eq("workspace_id", workspaceId)
        .eq("type", list)
        .order("order", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (orderError) throw orderError;
      const { error } = await supabase.from("tasks").insert({
        id: crypto.randomUUID(),
        user_id: userId,
        workspace_id: workspaceId,
        title: text,
        details: null,
        completed: false,
        type: list,
        is_priority: false,
        tags: [],
        due_date: null,
        assigned_to: null,
        images: [],
        order: endOfListOrder(last?.order),
      });
      if (error) throw error;
      return text;
    },
    onSuccess: (text) => {
      setAdded((prev) => [text, ...prev].slice(0, 5));
      setTitle("");
      inputRef.current?.focus();
    },
    onError: () => toast.error("Couldn't add that. Please try again."),
  });

  const noHousehold = workspace.isSuccess && !workspace.data;
  const canAdd = !!title.trim() && !!workspace.data && !add.isPending;
  const submit = () => {
    if (canAdd) add.mutate(title.trim());
  };

  return (
    <main className="min-h-[100dvh] bg-background px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-6">
      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} onSignIn={auth.onSignIn} onSignUp={auth.onSignUp} returnTo={returnTo} />
      <section className="mx-auto w-full max-w-md space-y-5">
        <h1 className="text-2xl font-semibold text-foreground">
          {list === "shopping" ? "Add to shopping 🍋" : "Add a to-do 🍈"}
        </h1>

        {session === null && (
          <div className="space-y-3">
            <p className="text-muted-foreground">Sign in to add to your lists.</p>
            <Button className="w-full" onClick={() => setAuthOpen(true)}>Sign in</Button>
          </div>
        )}

        {session && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <Input
              ref={inputRef}
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={list === "shopping" ? "What do you need?" : "What needs doing?"}
              aria-label={list === "shopping" ? "Shopping item" : "To-do"}
              enterKeyHint="done"
              autoComplete="off"
              maxLength={500}
              className="h-14"
              style={{ fontSize: "18px" }}
            />
            {workspace.isError && <p className="text-sm text-destructive" role="alert">Couldn't reach your lists. Check your connection and reopen this page.</p>}
            {noHousehold && <p className="text-sm text-muted-foreground" role="alert">Open honeydew once to set up your household, then come back here.</p>}
            <div className="grid grid-cols-2 gap-3">
              <Button type="button" variant="outline" onClick={() => navigate("/app")}>Done</Button>
              <Button type="submit" disabled={!canAdd}>{add.isPending ? "Adding…" : "Add"}</Button>
            </div>
            {added.length > 0 && (
              <ul className="space-y-2 pt-2" aria-label="Just added" aria-live="polite">
                {added.map((item, i) => (
                  <li key={`${item}-${i}`} className="flex items-center gap-2 text-muted-foreground">
                    <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                    <span className="truncate">{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </form>
        )}
      </section>
    </main>
  );
}
