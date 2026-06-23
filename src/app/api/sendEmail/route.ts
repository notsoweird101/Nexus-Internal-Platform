


import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, access, userType } = body;

    if (!email || !access) {
      return NextResponse.json({ message: "Email and access type are required" }, { status: 400 });
    }

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
                user: "generalagentstraining@gmail.com", // Sender email - using working credentials
                pass: "izea qjim fezb ljoo"
      },
    });

    let htmlContent = "";

    if (access === "Forum") {
      htmlContent = `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
          <h2 style="color:green; text-align: center;">You're Invited to the Forum!</h2>
          <p>Hello,</p>
          <p>You have been invited to join the <strong>Nexus Forums</strong>. Click the link below to log in and start engaging:</p>
          <div style="text-align: center; margin: 20px 0;">
            <a href="https://ga-forum.vercel.app" 
               style="background: green; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Login to Forum</a>
          </div>
          <p>If you did not request this invitation, please ignore this email.</p>
          <p style="margin-top: 30px; text-align: center; font-size: 12px; color: #777;">© 2025 Nexus. All rights reserved.</p>
        </div>
      `;
    } else if (access === "Trainee") {
      htmlContent = `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
          <h2 style="color:blue; text-align: center;">Welcome, Trainee!</h2>
          <p>Hello,</p>
          <p>You have been invited to join the <strong>Nexus Training Portal</strong>. Click the link below to log in and begin your training:</p>
          <div style="text-align: center; margin: 20px 0;">
            <a href="https://generalagents.training" 
               style="background: blue; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Login to Training</a>
          </div>
          <p>If you did not request this invitation, please ignore this email.</p>
          <p style="margin-top: 30px; text-align: center; font-size: 12px; color: #777;">© 2025 Nexus. All rights reserved.</p>
        </div>
      `;
    } else {
      return NextResponse.json({ message: "Invalid access type" }, { status: 400 });
    }

    await transporter.sendMail({
      from: "generalagentstraining@gmail.com",
      to: email,
      subject: "You're Invited - GeneralAgents",
      html: htmlContent,
    });

    return NextResponse.json({ message: "Invitation email sent successfully!" }, { status: 200 });
  } catch (error) {
    console.error("Email sending error:", error);
    return NextResponse.json({
      message: "Failed to send invitation email",
      error: error instanceof Error ? error.message : "Unknown error",
      details: error
    }, { status: 500 });
  }
}


