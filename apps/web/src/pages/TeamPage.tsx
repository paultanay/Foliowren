import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, UserMinus, Users } from "lucide-react";
import {
  getListTeamMembersQueryKey, useInviteTeamMember, useListTeamMembers, useRemoveTeamMember,
} from "@business-shield/api-client-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";

export function TeamPage() {
  const roster = useListTeamMembers();
  const [adding, setAdding] = useState(false);
  const [target, setTarget] = useState<{ id: number; email: string } | null>(null);
  const client = useQueryClient();
  const { toast } = useToast();
  const refresh = () => client.invalidateQueries({ queryKey: getListTeamMembersQueryKey() });

  const addContact = useInviteTeamMember({
    mutation: {
      onSuccess: () => {
        setAdding(false);
        toast({ title: "Contact saved" });
        void refresh();
      },
    },
  });
  const removeContact = useRemoveTeamMember({
    mutation: {
      onSuccess: () => {
        setTarget(null);
        toast({ title: "Contact removed" });
        void refresh();
      },
      onError: () => { void refresh(); },
    },
  });

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl px-4 py-8 md:px-8">
        <PageHeader
          title="Team roster"
          description="Keep a private list of contacts. Role labels are for reference only. Adding someone sends no email and grants no access."
          actions={
            <Dialog open={adding} onOpenChange={(open) => {
              if (addContact.isPending) return;
              addContact.reset();
              setAdding(open);
            }}>
              <DialogTrigger asChild>
                <Button><Plus className="h-4 w-4" /> Add contact</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add contact</DialogTitle>
                  <DialogDescription>This entry stays in your roster. No invitation will be sent.</DialogDescription>
                </DialogHeader>
                <form className="space-y-4" onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  const email = String(form.get("email")).trim();
                  const role = form.get("role");
                  if (role === "admin" || role === "member" || role === "viewer") {
                    addContact.mutate({ data: { email, role } });
                  }
                }}>
                  <div className="space-y-2">
                    <Label htmlFor="contact-email">Email address</Label>
                    <Input id="contact-email" name="email" type="email" required disabled={addContact.isPending} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="role">Role label</Label>
                    <select id="role" name="role" defaultValue="member" disabled={addContact.isPending}
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                      <option value="member">Member</option>
                      <option value="admin">Admin</option>
                      <option value="viewer">Viewer</option>
                    </select>
                  </div>
                  {addContact.isError && (
                    <p role="alert" className="text-sm text-destructive">
                      {addContact.error.status === 409 ? "That email is already in your roster." : "Could not save this contact. Check the email and try again."}
                    </p>
                  )}
                  <DialogFooter>
                    <Button type="button" variant="outline" disabled={addContact.isPending} onClick={() => setAdding(false)}>Cancel</Button>
                    <Button type="submit" disabled={addContact.isPending}>{addContact.isPending ? "Saving…" : "Save contact"}</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          }
        />
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4 text-primary" /> Contacts
              {roster.data && <Badge variant="secondary">{roster.data.length}</Badge>}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {roster.isLoading ? (
              <p role="status">Loading contacts…</p>
            ) : roster.isError ? (
              <div role="alert" className="space-y-3">
                <p>Could not load your roster.</p>
                <Button variant="outline" onClick={() => void roster.refetch()}>Try again</Button>
              </div>
            ) : roster.data?.length ? (
              <ul className="divide-y divide-border">
                {roster.data.map((contact) => (
                  <li key={contact.id} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1 break-words text-sm">
                      {contact.name && <p className="font-medium">{contact.name}</p>}
                      <p>{contact.email}</p>
                    </div>
                    <Badge variant="outline" className="capitalize">{contact.role}</Badge>
                    <Button variant="ghost" size="icon" className="shrink-0" aria-label={`Remove ${contact.email}`}
                      onClick={() => { removeContact.reset(); setTarget(contact); }}>
                      <UserMinus className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted-foreground">Add a contact to start your roster.</p>}
          </CardContent>
        </Card>
      </div>
      <Dialog open={!!target} onOpenChange={(open) => { if (!open && !removeContact.isPending) setTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove contact?</DialogTitle>
            <DialogDescription className="break-words">
              Remove {target?.email} from your roster? Account access will stay the same.
            </DialogDescription>
          </DialogHeader>
          {removeContact.isError && <p role="alert">Could not remove this contact. Check your roster and try again.</p>}
          <DialogFooter>
            <Button variant="outline" disabled={removeContact.isPending} onClick={() => setTarget(null)}>Cancel</Button>
            <Button variant="destructive" disabled={removeContact.isPending}
              onClick={() => target && removeContact.mutate({ id: target.id })}>
              {removeContact.isPending ? "Removing…" : "Remove contact"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
