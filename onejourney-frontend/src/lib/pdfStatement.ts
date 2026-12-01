import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface PdfStatementAccount {
  accountReference: string;
  maskedAccountNumber: string;
  accountType: string;
  branch: string;
  accountStatus: string;
  balance: number;
  activatedAt?: string;
}

export interface PdfStatementTxn {
  referenceNumber: string;
  transactionDate: string;
  description: string;
  transactionType: 'Credit' | 'Debit';
  amount: number;
  balanceAfter: number;
}

function formatInrPlain(amount: number) {
  return `INR ${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)}`;
}

export function downloadAccountStatementPdf(
  account: PdfStatementAccount,
  transactions: PdfStatementTxn[],
  customerName = 'OneBank Customer'
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Navy Header Bar
  doc.setFillColor(20, 43, 74); // #142B4A
  doc.rect(0, 0, 210, 32, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('OneBank  |  EaseBanking', 14, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(210, 240, 237);
  doc.text('ACCOUNT STATEMENT (DEMO / FICTIONAL DATA)', 14, 23);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8.5);
  doc.text(`Generated: ${new Date().toLocaleString('en-IN')}`, 196, 23, { align: 'right' });

  // Demo Notice Box
  doc.setFillColor(254, 243, 199);
  doc.setDrawColor(217, 154, 39);
  doc.roundedRect(14, 38, 182, 11, 2, 2, 'FD');
  doc.setTextColor(120, 53, 15);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(
    'DEMO MODE NOTICE: This is a fictional statement generated for assessment demonstration only.',
    18,
    45
  );

  // Account Summary Table
  autoTable(doc, {
    startY: 54,
    theme: 'grid',
    headStyles: { fillColor: [23, 74, 126], textColor: 255, fontSize: 9, fontStyle: 'bold' },
    bodyStyles: { fontSize: 9, textColor: [24, 40, 61] },
    head: [['Account Summary', 'Details']],
    body: [
      ['Account Holder', customerName],
      ['Account Type & Status', `${account.accountType} Account (${account.accountStatus})`],
      ['Masked Account Number', account.maskedAccountNumber],
      ['Account Reference', account.accountReference],
      ['Branch', account.branch],
      ['Available Demo Balance', formatInrPlain(account.balance)],
    ],
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 60, fillColor: [245, 248, 252] },
      1: { cellWidth: 122 },
    },
    margin: { left: 14, right: 14 },
  });

  // Transactions Table
  const afterSummaryY = (doc as any).lastAutoTable?.finalY ?? 115;

  doc.setTextColor(20, 43, 74);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Transaction History', 14, afterSummaryY + 10);

  autoTable(doc, {
    startY: afterSummaryY + 14,
    theme: 'striped',
    headStyles: { fillColor: [19, 168, 158], textColor: 255, fontSize: 8.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8.5, textColor: [24, 40, 61] },
    alternateRowStyles: { fillColor: [245, 248, 252] },
    head: [['Date', 'Reference', 'Description', 'Type', 'Amount', 'Balance After']],
    body:
      transactions.length > 0
        ? transactions.map((t) => [
            new Date(t.transactionDate).toLocaleDateString('en-IN'),
            t.referenceNumber,
            t.description,
            t.transactionType,
            `${t.transactionType === 'Credit' ? '+' : '-'}${formatInrPlain(t.amount)}`,
            formatInrPlain(t.balanceAfter),
          ])
        : [['—', '—', 'No transactions recorded', '—', '—', '—']],
    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 28 },
      2: { cellWidth: 58 },
      3: { cellWidth: 16 },
      4: { halign: 'right', cellWidth: 28 },
      5: { halign: 'right', cellWidth: 30 },
    },
    margin: { left: 14, right: 14 },
  });

  // Footer
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFontSize(8);
  doc.setTextColor(113, 128, 150);
  doc.text(
    'OneBank • EaseBanking Demo Platform — Not connected to real banking systems.',
    105,
    pageHeight - 10,
    { align: 'center' }
  );

  doc.save(`OneBank_Statement_${account.accountReference}.pdf`);
}

