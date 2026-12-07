using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace WmBanking.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddAiDocumentVerificationFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "AiConfidenceScore",
                table: "KycDocuments",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "AiVerificationStatus",
                table: "KycDocuments",
                type: "nvarchar(30)",
                maxLength: 30,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "AiVerificationSummary",
                table: "KycDocuments",
                type: "nvarchar(600)",
                maxLength: 600,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AiConfidenceScore",
                table: "KycDocuments");

            migrationBuilder.DropColumn(
                name: "AiVerificationStatus",
                table: "KycDocuments");

            migrationBuilder.DropColumn(
                name: "AiVerificationSummary",
                table: "KycDocuments");
        }
    }
}
