import bcrypt from 'bcryptjs';
 import User from '../models/user.model.js';
import generateTokenAndSetCookie from '../utils/generateToken.js';
 
 
 export const signup = async (req, res) => {
   try {
       const { fullName, username, password, confirmPassword, gender } = req.body;

       if (!fullName?.trim() || !username?.trim() || !password || !confirmPassword || !['male', 'female'].includes(gender)) {
         return res.status(400).json({ error: 'Please provide a name, username, password, and select a gender.' });
       }
       if (password.length < 6) {
         return res.status(400).json({ error: 'Password should be at least 6 characters long.' });
       }

       if(password !== confirmPassword) {
        return res.status(400).json({error:"Passwords don't match"})
       }

        const normalizedUsername = username.trim();
        const user = await User.findOne({ username: normalizedUsername });

       if(user)  {
        return res.status(400).json({error:"Username already exits"});
        }
       
        // HASH PASSWORD HERE
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);
        
        const avatarVariant = [...normalizedUsername].reduce((sum, character) => sum + character.charCodeAt(0), 0) % 2 + 1;

        const newUser = new User({
          fullName: fullName.trim(),
          username: normalizedUsername,
          password:hashedPassword,
          gender,
          profilePic: `/avatars/anime-${gender}-${avatarVariant}.svg`
        });

        if(newUser) {
          // Generate JWT token here 
          generateTokenAndSetCookie(newUser._id, res);
          await newUser.save();
        

        res.status(201).json({
          _id: newUser._id,
          fullName: newUser.fullName,
          username: newUser.username,
          profilePic: newUser.profilePic,
          gender: newUser.gender
        });
      }
      else {
        res.status(400).json({error: "Invalid user data"});
      }

      } catch (error) {

        console.error("Error in signup controller:", error.message);
        if (error?.code === 11000) return res.status(409).json({ error: 'That username is already taken. Choose another one.' });
        if (error?.name === 'ValidationError') return res.status(400).json({ error: Object.values(error.errors).map((item) => item.message).join(' ') });
        res.status(500).json({error:"Internal Server Error"});

      }
 };

 export const login = async (req, res) => {
  try {

    const {username, password} = req.body;
    const user = await User.findOne({username});
    const isPasswordCorrect = await bcrypt.compare(password, user?.password || "");
    
    if(!user || !isPasswordCorrect) {
      return res.status(400).json({error: " Invalid username or password"});
    }

    generateTokenAndSetCookie(user._id, res);

    res.status(200).json({
      _id: user._id,
      fullName: user.fullName,
      username: user.username,
      profilePic: user.profilePic,
      gender: user.gender
    });

  } catch (error) {

    console.log("Error in login controller", error.message);
        res.status(500).json({error:"Internal Server Error"});
    
  }
};

 export const logout = (req, res) => {
    try {

      res.cookie("jwt", "", {maxAge:0});
      res.status(200).json({message: "Logged out successsfully"});

    } catch (error) {

      console.log("Error in logout controller", error.message);
        res.status(500).json({error:"Internal Server Error"});
      
    }
 };
