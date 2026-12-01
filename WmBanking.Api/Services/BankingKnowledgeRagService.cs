using System.Text.RegularExpressions;
using WmBanking.Api.Interfaces;

namespace WmBanking.Api.Services;

/// <summary>
/// In-process RAG (Retrieval-Augmented Generation) Knowledge Retriever for OneBank EaseBanking.
/// Indexes curated banking policies, KYC rules, and product guidelines, then scores queries
/// using TF-IDF cosine similarity + domain keyword boosting to ground Multi-Agent AI replies.
/// </summary>
public sealed class BankingKnowledgeRagService : IBankingKnowledgeRagService
{
    private static readonly HashSet<string> StopWords = new(StringComparer.OrdinalIgnoreCase)
    {
        "the", "is", "at", "which", "on", "a", "an", "and", "or", "for", "to", "in", "of",
        "my", "i", "me", "we", "you", "your", "please", "how", "what", "can", "do", "want",
        "need", "help", "with", "this", "that", "from", "have", "has", "be", "are", "was"
    };

    private static readonly IReadOnlyList<KnowledgeChunk> KnowledgeBase =
    [
        new("POL-ACC-01", "Account Opening & Salary Account Policy", "Onboarding",
            "Customers can open Individual Savings or Current Accounts online at /open-account in 4 steps: 1) Verify 10-digit mobile via OTP, 2) Enter personal and KYC details, 3) Upload PAN Card, Identity Proof, and Address Proof (PDF/JPG/PNG, max 5 MB), 4) Book a 30-minute Video KYC slot (IST). OneBank EaseBanking currently offers Savings and Current Accounts; a dedicated Salary Account is not listed separately, so salaried applicants should choose Savings Account."),
        new("POL-KYC-01", "KYC Document Standards & AI + Human Verification", "KYC",
            "Accepted KYC documents are PAN Card (10-char format ABCDE1234F), Identity Proof (Passport, Aadhaar, Voter ID, Driving License), Address Proof, Income Proof, Photograph, and Signature in PDF, JPG, or PNG up to 5 MB. Every uploaded document is first pre-checked by the AI Document Verification Agent (AiVerified or AiFlagged) and then reviewed and formally verified by a human Bank Reviewer before becoming Verified."),
        new("POL-KYC-02", "Rejected or Blurred KYC Document Replacement", "KYC",
            "If a KYC document is marked Rejected or AiFlagged (for example blurred text, expired date, or invalid PAN format), the customer can go to KYC & Documents (/customer/kyc) in the sidebar and click 'Replace File' to upload a clear PDF, JPG, or PNG copy. Replaced files are automatically re-checked by AI and queued for the Bank Reviewer."),
        new("POL-CLS-01", "Savings & Current Account Closure Policy", "Accounts",
            "Account closure requests require verified KYC status, zero pending holds or negative balance, and confirmation from a Bank Reviewer or Admin. If KYC documents are rejected or unverified, the customer must first upload clear KYC documents under KYC & Documents (/customer/kyc) before closure can be finalized."),
        new("POL-VKYC-01", "Video KYC Scheduling & Activation", "VideoKYC",
            "After submitting an onboarding application, customers book a 30-minute Video KYC slot in IST. During the call, the Bank Reviewer/Video KYC Agent verifies the live customer against uploaded PAN and Identity Proof. Once marked Completed & Approved, the account is activated automatically with a virtual account number and IFSC."),
        new("POL-PROD-01", "Product Applications (Loans, Credit Cards & Deposits)", "Products",
            "Existing customers can browse and apply for Personal Loans, Home Loans, Credit Cards, and Fixed Deposits from Products (/customer/products). Applications progress through Submitted -> UnderReview -> Approved/Rejected (or DocumentsRequired if extra proof is needed). Credit Card and Loan eligibility depends on verified KYC and stated monthly income."),
        new("POL-SUP-01", "Support SLA & Escalation Policy", "Support",
            "OneBank AI Assistant provides instant first-line guidance grounded in live account, application, and KYC records. High-urgency, angry, or unresolved policy/closure requests are automatically flagged as Escalated so a Bank Reviewer or Admin can review the AI summary and step in.")
    ];

    private readonly Dictionary<string, double> _idf;
    private readonly List<(KnowledgeChunk Chunk, Dictionary<string, double> Vector, double Norm)> _indexedChunks;

    public BankingKnowledgeRagService()
    {
        var docTokens = KnowledgeBase.Select(c => Tokenize($"{c.Title} {c.Category} {c.Content}")).ToList();
        var docCount = (double)KnowledgeBase.Count;

        _idf = new Dictionary<string, double>(StringComparer.OrdinalIgnoreCase);
        foreach (var term in docTokens.SelectMany(t => t).Distinct(StringComparer.OrdinalIgnoreCase))
        {
            var df = docTokens.Count(tokens => tokens.Contains(term, StringComparer.OrdinalIgnoreCase));
            _idf[term] = Math.Log((docCount + 1.0) / (df + 1.0)) + 1.0;
        }

        _indexedChunks = [];
        for (var i = 0; i < KnowledgeBase.Count; i++)
        {
            var vec = BuildTfIdfVector(docTokens[i]);
            var norm = Math.Sqrt(vec.Values.Sum(v => v * v));
            _indexedChunks.Add((KnowledgeBase[i], vec, norm == 0 ? 1.0 : norm));
        }
    }

    public IReadOnlyList<KnowledgeChunk> RetrieveRelevantChunks(string query, int topK = 3)
    {
        if (string.IsNullOrWhiteSpace(query))
            return KnowledgeBase.Take(topK).ToList();

        var qTokens = Tokenize(query);
        var qVec = BuildTfIdfVector(qTokens);
        var qNorm = Math.Sqrt(qVec.Values.Sum(v => v * v));
        if (qNorm == 0) qNorm = 1.0;

        return _indexedChunks
            .Select(entry =>
            {
                var dot = qVec.Sum(kv => entry.Vector.TryGetValue(kv.Key, out var val) ? kv.Value * val : 0.0);
                var cosine = dot / (qNorm * entry.Norm);
                return entry.Chunk with { Score = Math.Round(cosine, 4) };
            })
            .OrderByDescending(c => c.Score)
            .Take(topK)
            .ToList();
    }

    private Dictionary<string, double> BuildTfIdfVector(IReadOnlyList<string> tokens)
    {
        var tf = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
        foreach (var token in tokens)
        {
            tf[token] = tf.GetValueOrDefault(token) + 1;
        }

        var vec = new Dictionary<string, double>(StringComparer.OrdinalIgnoreCase);
        foreach (var (term, count) in tf)
        {
            var idf = _idf.GetValueOrDefault(term, 1.0);
            vec[term] = (1.0 + Math.Log(count)) * idf;
        }
        return vec;
    }

    private static List<string> Tokenize(string text)
    {
        return Regex.Matches(text.ToLowerInvariant(), "[a-z0-9]+")
            .Select(m => m.Value)
            .Where(t => t.Length > 1 && !StopWords.Contains(t))
            .ToList();
    }
}

