type SessionDeleteClient = {
  from: (table: "planeringssession") => {
    delete: () => {
      eq: (column: "id", id: string) => {
        select: (columns: "id") => PromiseLike<{
          data: { id: string }[] | null;
          error: unknown;
        }>;
      };
    };
  };
};

/** Delete only the workshop; transferred goals are independent records. RLS authorizes the caller. */
export async function taBortMalverkstad(client: SessionDeleteClient, id: string): Promise<void> {
  const { data, error } = await client.from("planeringssession").delete().eq("id", id).select("id");
  if (error || !data?.length) throw new Error("Målverkstaden kunde inte tas bort. Du behöver ha rätt att ändra mål för enheten.");
}