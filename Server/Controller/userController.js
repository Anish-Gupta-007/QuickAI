import sql from "../Configs/DB.js";

export const getUserCreations = async (req, res) => {
  try {
    const { userId } = req.auth();
    const creations =
      await sql` SELECT * FROM CREATIONS WHERE user_id = ${userId} ORDER BY created_at DESC`;
    res.json({ success: true, creations });
  } catch (error) {
    console.error("Error fetching user creations:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getPublishedCreations = async (req, res) => {
  try {
    const creations =
      await sql` SELECT * FROM CREATIONS WHERE publish = true ORDER BY created_at DESC`;
    res.json({ success: true, creations });
  } catch (error) {
    console.error("Error fetching published creations:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const toggleLikedCreations = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { id } = req.body;
    const [creation] = await sql`SELECT * FROM CREATIONS WHERE id = ${id}`;
    if (!creation) {
      return res.status(404).json({ message: "Creation not found" });
    }

    const currentLikes = creation.likes;
    const userIdStr = userId.toString();

    let updatedLikes;
    let message;
    if (currentLikes.includes(userIdStr)) {
      updatedLikes = currentLikes.filter((user) => user !== userIdStr);
      message = "Creation unliked";
    } else {
      updatedLikes = [...currentLikes, userIdStr];
      message = "Creation liked";
    }

    const formatedLikes = `{${updatedLikes.join(",")}}`;
    await sql`UPDATE CREATIONS SET likes = ${formatedLikes}::text[] WHERE id = ${id}`;

    const creations =
      await sql` SELECT * FROM CREATIONS WHERE publish = true ORDER BY created_at DESC`;
    res.json({ success: true, message });
  } catch (error) {
    console.error("Error fetching liked creations:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
