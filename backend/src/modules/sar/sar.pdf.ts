
import PDFDocument from "pdfkit";

import type { ISARReport } from "./SARReport.model.js";

export const generateSARPDF = (report: ISARReport) => {
  const doc = new PDFDocument({
    size: "A4",
    margins: {
      top: 55,
      bottom: 55,
      left: 55,
      right: 55,
    },
    bufferPages: true,
    info: {
      Title: `${report.reportType} - ${report.reportNumber}`,
      Author: "FinCrime AI",
      Subject: "Suspicious Activity Report",
    },
  });

  const pageWidth = 485;

  const addSection = (heading: string, content: string) => {
    doc.moveDown(1);

    doc
      .font("Helvetica-Bold")
      .fontSize(13)
      .fillColor("#172554")
      .text(heading);

    doc.moveDown(0.4);

    doc
      .font("Helvetica")
      .fontSize(10)
      .fillColor("#333333")
      .text(content || "Not available", {
        width: pageWidth,
        lineGap: 4,
        align: "left",
      });
  };

  const addList = (heading: string, items: string[]) => {
    doc.moveDown(1);

    doc
      .font("Helvetica-Bold")
      .fontSize(13)
      .fillColor("#172554")
      .text(heading);

    doc.moveDown(0.4);

    if (!items.length) {
      doc
        .font("Helvetica")
        .fontSize(10)
        .fillColor("#555555")
        .text("No information provided.");

      return;
    }

    items.forEach((item) => {
      doc
        .font("Helvetica")
        .fontSize(10)
        .fillColor("#333333")
        .text(`- ${item}`, {
          width: pageWidth,
          lineGap: 3,
          indent: 5,
        });

      doc.moveDown(0.3);
    });
  };

  const formatDate = (date?: Date) => {
    if (!date) return "Not available";

    return new Date(date).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Kolkata",
    });
  };


  doc
    .font("Helvetica-Bold")
    .fontSize(20)
    .fillColor("#172554")
    .text("FINCRIME AI");

  doc
    .font("Helvetica")
    .fontSize(10)
    .fillColor("#64748b")
    .text("Financial Crime Detection and Compliance Platform");

  doc.moveDown(1);

  doc
    .moveTo(55, doc.y)
    .lineTo(540, doc.y)
    .strokeColor("#cbd5e1")
    .stroke();

  doc.moveDown(1);


  doc
    .font("Helvetica-Bold")
    .fontSize(17)
    .fillColor("#111827")
    .text(
      report.reportType === "SAR"
        ? "SUSPICIOUS ACTIVITY REPORT"
        : "SUSPICIOUS TRANSACTION REPORT"
    );

  doc.moveDown(0.8);

  
  doc
    .font("Helvetica-Bold")
    .fontSize(10)
    .fillColor("#333333")
    .text(`Report Number: ${report.reportNumber}`);

  doc.text(`Report Type: ${report.reportType}`);
  doc.text(`Status: ${report.status.toUpperCase()}`);
  doc.text(`Created: ${formatDate(report.createdAt)}`);
  doc.text(`Generated: ${formatDate(report.generatedAt)}`);

  if (report.generatedByModel) {
    doc.text(`AI Model: ${report.generatedByModel}`);
  }

  if (report.reviewedAt) {
    doc.text(`Reviewed: ${formatDate(report.reviewedAt)}`);
  }

  doc.moveDown(0.5);

  doc
    .moveTo(55, doc.y)
    .lineTo(540, doc.y)
    .strokeColor("#cbd5e1")
    .stroke();

  const narrative = report.narrative;

  
  addSection("1. Executive Summary", narrative.executive_summary);

  addSection("2. Customer Profile", narrative.customer_profile);

  addSection("3. Account Activity", narrative.account_activity);

  addSection(
    "4. Suspicious Activity",
    narrative.suspicious_activity
  );

  addSection(
    "5. Transaction Analysis",
    narrative.transaction_analysis
  );

  addList("6. Risk Indicators", narrative.risk_indicators);

  addList("7. Supporting Facts", narrative.supporting_facts);

  addList(
    "8. Missing Information",
    narrative.missing_information
  );

  addList(
    "9. Analyst Review Notes",
    narrative.analyst_review_notes
  );

  if (report.reviewedBy) {
    doc.moveDown(1);

    doc
      .font("Helvetica-Bold")
      .fontSize(13)
      .fillColor("#172554")
      .text("10. Review Information");

    doc.moveDown(0.4);

    doc
      .font("Helvetica")
      .fontSize(10)
      .fillColor("#333333")
      .text(`Decision: ${report.status.toUpperCase()}`);

    doc.text(`Review Date: ${formatDate(report.reviewedAt)}`);

    if (report.reviewNote) {
      doc.moveDown(0.3);
      doc.text(`Review Note: ${report.reviewNote}`, {
        width: pageWidth,
        lineGap: 4,
      });
    }
  }

  
  doc.moveDown(1);

  doc
    .font("Helvetica-Bold")
    .fontSize(9)
    .fillColor("#991b1b")
    .text("CONFIDENTIAL - RESTRICTED ACCESS");

  doc
    .font("Helvetica")
    .fontSize(8)
    .fillColor("#555555")
    .text(
      "This document contains confidential financial crime review information. " +
      "It is intended only for authorised personnel. AI-generated content " +
      "must be interpreted alongside verified source records and human review."
    );

 
  const range = doc.bufferedPageRange();

  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);

    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor("#64748b")
      .text(
        `FinCrime AI | ${report.reportNumber} | Page ${i + 1}`,
        55,
        770,
        {
          width: pageWidth,
          align: "center",
          lineBreak: false,
        }
      );
  }

  doc.end();

  return doc;
};
