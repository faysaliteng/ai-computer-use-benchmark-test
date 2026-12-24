// For the page a run opens with, after its own `tell`: is this page the window in front?
// The test begins only then, so that no picture of another window goes to an AI.
{
  let was = null;
  const look = () => {
    const front = !document.hidden && document.hasFocus();
    if (front !== was) tell(front ? 'front' : 'behind');
    was = front;
  };
  look();
  setInterval(look, 200);
}
