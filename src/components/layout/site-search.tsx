"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SearchOutlined } from "@ant-design/icons";
import { AutoComplete, Input } from "antd";
import { searchSite, type SearchGroup } from "@/app/actions/search";
import { useDebouncedCallback } from "@/hooks/use-debounced-callback";
import { unwrap } from "@/lib/action";

/** Search box in the title bar. Picking a result opens it. */
export function SiteSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [groups, setGroups] = useState<SearchGroup[]>([]);
  const [note, setNote] = useState<string | null>(null);
  // Replies can arrive out of order; only the newest one is shown.
  const latest = useRef(0);

  const search = useDebouncedCallback(async (text: string) => {
    const id = ++latest.current;
    try {
      const found = unwrap(await searchSite(text));
      if (id !== latest.current) return;
      setGroups(found);
      setNote(found.length === 0 ? "Nothing found" : null);
    } catch {
      if (id !== latest.current) return;
      setGroups([]);
      setNote("Search is not working. Try again.");
    }
  }, 200);

  const reset = () => {
    latest.current++;
    setGroups([]);
    setNote(null);
  };

  return (
    <AutoComplete
      className="w-full"
      defaultActiveFirstOption
      value={query}
      options={groups.map((group) => ({
        label: group.title,
        options: group.hits.map((hit) => ({
          value: hit.href,
          label: (
            <span className="flex items-baseline justify-between gap-3">
              <span className="truncate">{hit.label}</span>
              {hit.detail ? (
                <span className="truncate text-xs text-muted-foreground">{hit.detail}</span>
              ) : null}
            </span>
          ),
        })),
      }))}
      notFoundContent={note}
      onSearch={(text) => {
        setQuery(text);
        if (text.trim()) search(text);
        else reset();
      }}
      onSelect={(href: string) => {
        setQuery("");
        reset();
        router.push(href);
      }}
    >
      <Input
        prefix={<SearchOutlined className="me-1 text-muted-foreground!" />}
        placeholder="Search teams, adjudicators, venues"
        aria-label="Search teams, adjudicators and venues"
        className="h-8 border-border! text-[13px]!"
      />
    </AutoComplete>
  );
}
