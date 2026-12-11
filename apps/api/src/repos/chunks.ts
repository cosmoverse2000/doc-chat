import { sql } from "drizzle-orm";

import { db } from "../db/client.js";

const CANDIDATES = 40;
const RRF_K = 60;

export type RetrievedChunk = {
  id: string;
  documentId: string;
  title: string;
  page: number;
  content: string;
};

// Hybrid search over the user's current versions: vector + keyword legs, fused with RRF
export async function searchChunks(
  userId: string,
  query: string,
  embedding: number[],
  limit: number,
): Promise<RetrievedChunk[]> {
  const vector = JSON.stringify(embedding);
  return db.transaction(async (tx) => {
    // HNSW filters after the index scan; keep scanning until enough of this user's rows match
    await tx.execute(sql`set local hnsw.iterative_scan = relaxed_order`);
    const result = await tx.execute<RetrievedChunk>(sql`
      with vector_hits as (
        select id, row_number() over (order by distance) as rank from (
          select c.id, c.embedding <=> ${vector}::vector as distance
          from chunks c
          join document_versions v on v.id = c.version_id and v.is_current
          where c.user_id = ${userId}
          order by distance
          limit ${CANDIDATES}
        ) nearest
      ),
      keyword_hits as (
        select id, row_number() over (order by score desc) as rank from (
          -- plainto_tsquery ANDs every term; OR them so a question matches partial overlaps
          select c.id, ts_rank_cd(c.tsv, t.q) as score
          from chunks c
          join document_versions v on v.id = c.version_id and v.is_current
          cross join (
            select replace(plainto_tsquery('english', ${query})::text, ' & ', ' | ')::tsquery as q
          ) t
          where c.user_id = ${userId} and c.tsv @@ t.q
          order by score desc
          limit ${CANDIDATES}
        ) matched
      ),
      fused as (
        select id, sum(1.0 / (${RRF_K} + rank)) as score
        from (select * from vector_hits union all select * from keyword_hits) hits
        group by id
      )
      select c.id, d.id as "documentId", d.title, c.page, c.content
      from fused f
      join chunks c on c.id = f.id
      join document_versions v on v.id = c.version_id
      join documents d on d.id = v.document_id and d.user_id = ${userId}
      order by f.score desc
      limit ${limit}
    `);
    return result.rows;
  });
}
