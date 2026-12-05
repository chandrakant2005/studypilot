import passport from 'passport';
import { Strategy as LocalStrategy } from 'passport-local';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';

passport.use(
  new LocalStrategy(async (username, password, done) => {
    try {
      const user = await User.findOne({ username: String(username).trim().toLowerCase() });
      if (!user) return done(null, false, { message: 'Invalid username or password.' });
      const ok = await bcrypt.compare(password, user.password);
      if (!ok) return done(null, false, { message: 'Invalid username or password.' });
      return done(null, user);
    } catch (err) {
      return done(err);
    }
  })
);

passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id).select('-password');
    done(null, user || false);
  } catch (err) {
    done(err);
  }
});

export default passport;
