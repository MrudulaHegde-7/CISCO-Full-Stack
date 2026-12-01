function Home({ count, increment, decrement, reset }) {
  return (
    <main className="container">
      <h1>Home</h1>
      <p className="home-copy">Counter</p>
      <h2>Count: {count}</h2>
      <button onClick={increment}>Increment</button>
      <button onClick={decrement}>Decrement</button>
      <button onClick={reset}>Reset</button>
    </main>
  )
}

export default Home