/* Original practice material. Add questions here; do not copy official test materials.
 * type: opinion | description | request | questions | directions | narration
 * An image can be {tile: 0..15, alt: "..."} or {src: "relative-local-image.webp", alt: "..."}.
 * Directions must have 4 pictures; narration must have 4–6; opinion must have 2–3.
 */
window.ToeflSpeakingQuestions = [
  {
    id: "opinion-activities", type: "opinion",
    pictures: [
      {tile: 0, alt: "A child riding a bike", label: "ride a bike"},
      {tile: 1, alt: "A child drawing a picture", label: "draw pictures"},
      {tile: 2, alt: "A child playing soccer", label: "play soccer"}
    ],
    words: ["ride a bike", "draw pictures", "play soccer", "fun", "outside"],
    prompt: "Which activity would you like to do after school? Choose one and tell me why.",
    model: "I'd like to ride my bike because it is fun. I like playing outside."
  },
  {
    id: "description-picnic", type: "description",
    pictures: [{tile: 3, alt: "A dog wearing sunglasses on a picnic blanket"}],
    words: ["dog", "sunglasses", "picnic", "basket"],
    prompt: "Look at the picture. What do you see? Tell me what is unusual about the picture.",
    model: "There is a dog on a picnic blanket. It is wearing sunglasses. That is unusual because dogs don't usually wear sunglasses."
  },
  {
    id: "request-pencil", type: "request",
    pictures: [{tile: 4, alt: "Two children sitting at desks; one has a pencil"}],
    words: ["pencil", "borrow", "please"],
    prompt: "You need a pencil. Your classmate has an extra pencil. What would you say to your classmate?",
    model: "Could I borrow your pencil, please?"
  },
  {
    id: "questions-new-student", type: "questions",
    pictures: [{tile: 5, alt: "A new student with a backpack at school"}],
    words: ["name", "favorite", "sport", "pet"],
    prompt: "A new student has joined your class. Ask the student three questions to get to know them.",
    model: "What's your name? What's your favorite sport? Do you have a pet?"
  },
  {
    id: "directions-plant", type: "directions",
    pictures: [
      {tile: 6, alt: "Putting soil into a flowerpot"},
      {tile: 7, alt: "Putting seeds into the soil"},
      {tile: 8, alt: "Watering the soil"},
      {tile: 9, alt: "A plant growing in a pot on a sunny windowsill"}
    ],
    words: ["pot", "soil", "seeds", "water", "sunny"],
    prompt: "Look at the pictures. Tell me how to plant a seed, from the first step to the last step.",
    model: "First, put some soil in a pot. Next, put the seeds in the soil. Then, water the soil. Finally, put the pot in a sunny place and let the plant grow."
  },
  {
    id: "narration-puppy", type: "narration",
    pictures: [
      {tile: 10, alt: "A boy walking in a park"},
      {tile: 11, alt: "The boy finds a puppy sitting alone"},
      {tile: 12, alt: "The boy looks at the puppy's collar tag"},
      {tile: 13, alt: "An adult uses a phone while the boy waits with the puppy"},
      {tile: 14, alt: "The puppy's owner arrives"},
      {tile: 15, alt: "The boy waves as the owner walks away with the puppy"}
    ],
    words: ["park", "lost puppy", "collar", "phone", "owner", "goodbye"],
    prompt: "Tell me the story from the beginning to the end. Use the pictures and words to help you.",
    model: "A boy was walking in the park when he found a lost puppy. He looked at its collar and asked an adult for help. She called the owner. The owner came to get the puppy, and the boy waved goodbye."
  },
  {
    "id": "opinion-school-trip",
    "type": "opinion",
    "pictures": [
      {
        "src": "toefl-trip-zoo.webp",
        "alt": "Children visiting a zoo and looking at a giraffe",
        "label": "zoo"
      },
      {
        "src": "toefl-trip-aquarium.webp",
        "alt": "Children looking at fish and a sea turtle at an aquarium",
        "label": "aquarium"
      },
      {
        "src": "toefl-trip-museum.webp",
        "alt": "Children looking at a solar system model in a science museum",
        "label": "science museum"
      }
    ],
    "words": [
      "zoo",
      "aquarium",
      "science museum",
      "animals",
      "planets"
    ],
    "prompt": "Your class is going on a school trip. Which place would you like to visit? Choose one and tell me why.",
    "model": "I'd like to go to the aquarium because I love sea animals. I want to see a sea turtle."
  },
  {
    "id": "questions-pet-rabbit",
    "type": "questions",
    "pictures": [
      {
        "src": "toefl-pet-rabbit.webp",
        "alt": "A child holding a pet rabbit at home"
      }
    ],
    "words": [
      "rabbit",
      "name",
      "age",
      "food"
    ],
    "prompt": "Your friend has a new pet rabbit. Ask your friend three questions about the rabbit.",
    "model": "What's your rabbit's name? How old is it? What does it like to eat?"
  }
];
