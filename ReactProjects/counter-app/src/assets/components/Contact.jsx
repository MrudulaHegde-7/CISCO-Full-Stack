function Contact() {
  return (
    <main>
      <h1>Contact</h1>
      <form>
        <label>
          Name
          <input type="text" name="name" autoComplete="name" required />
        </label>
        <label>
          Email
          <input type="email" name="email" autoComplete="email" required />
        </label>
        <label>
          Message
          <textarea name="message" rows="4" required />
        </label>
        <button type="submit">Send message</button>
      </form>
    </main>
  )
}

export default Contact