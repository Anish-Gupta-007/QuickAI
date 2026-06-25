import OpenAI from "openai";
import sql from "../Configs/DB.js";
import FormData from "form-data";
import { clerkClient } from "@clerk/express";
import axios from "axios";
import { v2 as cloudinary } from "cloudinary";
import fs from "fs";
// import pdf from "pdf-parse/lib/pdf-parse.js";
import pdfParse from "pdf-parse-new";
const AI = new OpenAI({
  apiKey: process.env.GEMINI_API_KEY,
  baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
});

// Artical generation code logic

export const generateArticle = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { prompt, length } = req.body;
    const plan = req.plan;
    const free_usage = req.free_usage;

    if (plan !== "premium" && free_usage >= 10) {
      return res.status(400).json({
        success: false,
        message:
          "You have exhausted your free usage. Please upgrade to premium plan.",
      });
    }

    const response = await AI.chat.completions.create({
      model: "gemini-2.5-flash",
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.7,
      max_tokens: length,
    });
    const content = response.choices[0].message.content;
    console.log(content);
    await sql`INSERT INTO creations (user_id, prompt, content, type) VALUES (${userId}, ${prompt}, ${content}, 'article')`;

    if (plan !== "premium") {
      await clerkClient.users.updateUserMetadata(userId, {
        privateMetadata: {
          free_usage: free_usage + 1,
        },
      });
    }

    res.json({ success: true, content });
    console.log("PLAN:", plan);
    console.log("FREE_USAGE:", free_usage);
  } catch (error) {
    if (error.status === 429 || (error.message && error.message.includes("429"))) {
      return res.status(429).json({ success: false, message: "your limit is over , try again in sometime" });
    }
    res.status(500).json({ success: false, message: error.message });
    console.log(error.message);
  }
};

// BlogTitle generation code logic

export const generateBlogTitle = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { prompt } = req.body;
    const plan = req.plan;
    const free_usage = req.free_usage;

    if (plan !== "premium" && free_usage >= 10) {
      return res.status(400).json({
        success: false,
        message:
          "You have exhausted your free usage. Please upgrade to premium plan.",
      });
    }

    const response = await AI.chat.completions.create({
      model: "gemini-2.5-flash",
      messages: [
        {
          role: "user",
          content: `Generate only ONE catchy SEO-friendly blog title about ${prompt}.

Rules:
- Return only the title
- No intro text
- No explanation
- No "Here is"
- No numbering
- No quotation marks
- Just one clean blog title only`,
        },
      ],
      temperature: 0.7,
      max_tokens: 500,
    });
    // const content = response.choices[0].message.content;
    const content = response?.choices?.[0]?.message?.content?.trim();
    console.log(content);

    if (!content) {
      return res.status(500).json({
        success: false,
        message: "Failed to generate blog title. Please try again.",
      });
    }
    await sql`INSERT INTO creations (user_id, prompt, content, type) VALUES (${userId}, ${prompt}, ${content}, 'blog_title')`;

    if (plan !== "premium") {
      await clerkClient.users.updateUserMetadata(userId, {
        privateMetadata: {
          free_usage: free_usage + 1,
        },
      });
    }
    res.json({ success: true, content });
    console.log("PLAN:", plan);
    console.log("FREE_USAGE:", free_usage);
  } catch (error) {
    if (error.status === 429 || (error.message && error.message.includes("429"))) {
      return res.status(429).json({ success: false, message: "your limit is over , try again in sometime" });
    }
    res.status(500).json({ success: false, message: error.message });
    console.log(error.message);
  }
};

// Generate image code logic

export const generateImage = async (req, res) => {
  try {
    console.log("API HIT");
    const { userId } = req.auth();
    const { prompt, publish } = req.body;
    const plan = req.plan;

    console.log("STEP 1");

    if (plan !== "premium") {
      return res.status(400).json({
        success: false,
        message: "Only premium users can generate images.",
      });
    }
    console.log("STEP 2");
    const formData = new FormData();
    formData.append("prompt", prompt);

    console.log("STEP 3");
    const { data } = await axios.post(
      "https://clipdrop-api.co/text-to-image/v1",
      formData,
      {
        headers: { "x-api-key": process.env.CLIPDROP_API_KEY },
        responseType: "arraybuffer",
      },
    );
    console.log(process.env.CLIPDROP_API_KEY);
    console.log("STEP 4");

    const base64Image = `data:image/png;base64,${Buffer.from(data, "binary").toString("base64")}`;
    console.log("STEP 5");
    const { secure_url } = await cloudinary.uploader.upload(base64Image);
    console.log("STEP 6");
    await sql`INSERT INTO creations (user_id, prompt, content, type,publish) VALUES (${userId}, ${prompt}, ${secure_url}, 'image', ${publish ?? false})`;

    res.json({ success: true, content: secure_url });
    console.log("STEP 7");
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
    console.log(error.message);
    console.log("catch block runing");
  }
};

// Generate RemoveImageBackground code logic

export const removeImageBackground = async (req, res) => {
  try {
    const { userId } = req.auth();
    const image = req.file;
    const plan = req.plan;

    if (plan !== "premium") {
      return res.status(400).json({
        success: false,
        message: "Only premium users can generate images.",
      });
    }

    const { secure_url } = await cloudinary.uploader.upload(image.path, {
      transformation: [
        {
          effect: "background_removal",
          background_removal: "remove_the_background",
        },
      ],
    });

    await sql`
  INSERT INTO creations (user_id, prompt, content, type)
  VALUES (
    ${userId},
    'Remove Image Background',
    ${secure_url},
    'image'
  )
`;
    res.json({ success: true, content: secure_url });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
    console.log(error.message);
  }
};

// Remove Object from image code logic

export const removeImageObject = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { object } = req.body;
    const image = req.file;
    const plan = req.plan;

    if (plan !== "premium") {
      return res.status(400).json({
        success: false,
        message: "Only premium users can generate images.",
      });
    }

    const { public_id } = await cloudinary.uploader.upload(image.path);

    const imageUrl = cloudinary.url(public_id, {
      transformation: [
        {
          effect: `gen_remove:${object}`,
          resource_type: "image",
        },
      ],
    });

    await sql`
  INSERT INTO creations (user_id, prompt, content, type)
  VALUES (
    ${userId},
    ${`Remove ${object} from image`},
    ${imageUrl},
    'image'
  )
`;

    res.json({ success: true, content: imageUrl });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
    console.log(error.message);
  }
};

// Review Resume code logic

export const reviewResume = async (req, res) => {
  try {
    const { userId } = req.auth();
    const resume = req.file;
    const plan = req.plan;

    if (plan !== "premium") {
      return res.status(400).json({
        success: false,
        message: "Only premium users can generate images.",
      });
    }

    if (resume.size > 5 * 1024 * 1024) {
      return res.status(400).json({
        success: false,
        message: "Resume size should be less than 5MB.",
      });
    }

    const dataBuffer = fs.readFileSync(resume.path);
    const pdfData = await pdfParse(dataBuffer, { verbosityLevel: 0 });

    const prompt = `Review my resume and provide feedback: ${pdfData.text}`;

    const response = await AI.chat.completions.create({
      model: "gemini-3-flash-preview",
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.7,
      max_tokens: 1000,
    });
    const content = response.choices[0].message.content;
    await sql`
  INSERT INTO creations (user_id, prompt, content, type)
  VALUES (
    ${userId},
    'review the Uploaded resume',
    ${content},
    'Resume Review'
  )
`;

    res.json({ success: true, content });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
    console.log(error.message);
  }
};
