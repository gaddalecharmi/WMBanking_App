namespace WmBanking.Api.Interfaces;

public record KnowledgeChunk(
    string Id,
    string Title,
    string Category,
    string Content,
    double Score = 0);

public interface IBankingKnowledgeRagService
{
    IReadOnlyList<KnowledgeChunk> RetrieveRelevantChunks(string query, int topK = 3);
}

